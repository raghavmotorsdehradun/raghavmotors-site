import { Component, type RefObject } from 'preact';
import './photos.css';
import { CropDialog } from './CropDialog';
import {
  decodeFile,
  emptyTrace,
  encodePhoto,
  makeWorking,
  PhotoError,
  releaseCanvas,
  type CropState,
  type PhotoTrace,
  type PipelineDeps,
  type ProcessedPhoto,
} from './process';

export type { ProcessedPhoto } from './process';

/** Implemented by package D's AdminData (supabase + demo). */
export interface PhotoStore {
  /** sortOrder is the number of photos already saved; the database now assigns sort_order itself (trigger), so a store may ignore it. */
  upload(productId: string, file: ProcessedPhoto, sortOrder: number): Promise<{ id: string; path_thumb: string; path_full: string }>;
  remove(imageId: string): Promise<void>;
  reorder(productId: string, imageIds: string[]): Promise<void>;
  /** Display URL (/img/... or blob: in demo). */
  url(pathThumb: string): string;
}

export interface PhotoManagerHandle {
  uploadPending(productId: string): Promise<{ ok: number; failed: number }>;
  hasPending(): boolean;
}

export interface PhotoManagerProps {
  productId: string | null;
  images: { id: string; path_thumb: string; sort_order: number }[];
  store: PhotoStore;
  /** Default 6. */
  max?: number;
  onChange?(): void;
  /** Optional alternative to `ref`: receives the handle once mounted. */
  handleRef?: RefObject<PhotoManagerHandle> | ((h: PhotoManagerHandle | null) => void);
  /** Test hook: replace decoders and encoders to force fallback paths. */
  deps?: PipelineDeps;
  /** Test hook: called with the trace of every processed photo. */
  onTrace?(t: PhotoTrace & { file: string; ms: number; processed?: ProcessedPhoto }): void;
}

type ItemState = 'queued' | 'processing' | 'cropping' | 'ready' | 'uploading' | 'failed';

interface LocalItem {
  key: string;
  name: string;
  state: ItemState;
  processed?: ProcessedPhoto;
  previewUrl?: string;
  error?: string;
  /** Which stage failed, so Retry knows what to redo. */
  failedAt?: 'process' | 'upload';
}

interface Extra {
  id: string;
  path_thumb: string;
}

interface State {
  local: LocalItem[];
  extra: Extra[];
  removed: string[];
  order: string[] | null;
  selected: string | null;
  confirmDelete: boolean;
  notice: string;
  noticeKind: 'info' | 'error';
  crop: { key: string; position: string; hasMore: boolean } | null;
  dragging: string | null;
}

const MAX_DEFAULT = 6;
let keySeq = 0;

function friendly(e: unknown): string {
  if (e instanceof PhotoError) return e.message;
  const msg = (e as { message?: string })?.message ?? '';
  if (/fetch|network|offline|Failed to|Load failed/i.test(msg)) return 'No internet. Your photo is kept, tap Retry.';
  return msg ? `Upload failed: ${msg}` : 'Upload failed. Tap Retry.';
}

export class PhotoManager extends Component<PhotoManagerProps, State> implements PhotoManagerHandle {
  state: State = {
    local: [],
    extra: [],
    removed: [],
    order: null,
    selected: null,
    confirmDelete: false,
    notice: '',
    noticeKind: 'info',
    crop: null,
    dragging: null,
  };

  private files = new Map<string, File>();
  private queue: string[] = [];
  private pumping: Promise<void> | null = null;
  private uploadChain: Promise<unknown> = Promise.resolve();
  private reorderChain: Promise<unknown> = Promise.resolve();
  private cropResolve: ((v: CropState | 'skip' | 'all') => void) | null = null;
  private autoCentre = false;
  private working: HTMLCanvasElement | null = null;
  private gone = false;
  private inputId = `pm-file-${++keySeq}`;

  componentDidMount() {
    this.setHandle(this);
  }
  componentWillUnmount() {
    this.gone = true;
    this.setHandle(null);
    this.state.local.forEach((i) => i.previewUrl && URL.revokeObjectURL(i.previewUrl));
    releaseCanvas(this.working);
  }
  componentDidUpdate(prev: PhotoManagerProps) {
    const sig = (p: PhotoManagerProps) => p.images.map((i) => `${i.id}:${i.sort_order}`).join(',');
    if (sig(prev) !== sig(this.props)) {
      const ids = new Set(this.props.images.map((i) => i.id));
      this.setState((s) => ({
        order: null,
        extra: s.extra.filter((x) => !ids.has(x.id)),
        removed: s.removed.filter((id) => ids.has(id)),
      }));
    }
  }
  private setHandle(h: PhotoManagerHandle | null) {
    const r = this.props.handleRef;
    if (!r) return;
    if (typeof r === 'function') r(h);
    else (r as { current: PhotoManagerHandle | null }).current = h;
  }

  // ------------------------------------------------------------ handle

  hasPending(): boolean {
    return this.state.local.length > 0;
  }

  async uploadPending(productId: string): Promise<{ ok: number; failed: number }> {
    // Let photos that are still being processed finish (not ones waiting on the crop screen).
    if (this.pumping && !this.state.crop) await this.pumping;
    let ok = 0;
    let failed = 0;
    const todo = this.state.local.filter((i) => i.state === 'ready' || (i.state === 'failed' && i.processed));
    for (const it of todo) {
      if (await this.uploadItem(it.key, productId)) ok++;
      else failed++;
    }
    // Anything still unprocessed or waiting on the crop screen was not saved.
    failed += this.state.local.filter((i) => !todo.some((t) => t.key === i.key) && i.state !== 'failed').length;
    failed += this.state.local.filter((i) => i.state === 'failed' && !i.processed).length;
    return { ok, failed };
  }

  // ------------------------------------------------------------ derived

  private savedImages() {
    const removed = new Set(this.state.removed);
    const base = [...this.props.images].sort((a, b) => a.sort_order - b.sort_order).filter((i) => !removed.has(i.id));
    const have = new Set(base.map((i) => i.id));
    const extra = this.state.extra.filter((x) => !have.has(x.id) && !removed.has(x.id)).map((x, n) => ({ ...x, sort_order: 1e6 + n }));
    const all = [...base, ...extra];
    const o = this.state.order;
    if (!o) return all;
    const pos = new Map(o.map((id, n) => [id, n]));
    return all.sort((a, b) => (pos.get(a.id) ?? 1e9) - (pos.get(b.id) ?? 1e9));
  }

  private total() {
    return this.savedImages().length + this.state.local.length;
  }
  private max() {
    return this.props.max ?? MAX_DEFAULT;
  }

  // ------------------------------------------------------------ picking and processing

  private onPick = (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = '';
    if (!files.length) return;
    const room = Math.max(0, this.max() - this.total());
    const take = files.slice(0, room);
    if (files.length > take.length) {
      this.say(`Only ${this.max()} photos per product. ${files.length - take.length} not added.`, 'error');
    } else this.say('', 'info');
    const items: LocalItem[] = take.map((f) => {
      const key = `l${++keySeq}`;
      this.files.set(key, f);
      this.queue.push(key);
      return { key, name: f.name || 'photo', state: 'queued' };
    });
    this.setState((s) => ({ local: [...s.local, ...items] }));
    this.pump();
  };

  private say(notice: string, noticeKind: 'info' | 'error' = 'info') {
    this.setState({ notice, noticeKind });
  }

  private patch(key: string, p: Partial<LocalItem>) {
    if (this.gone) return;
    this.setState((s) => ({ local: s.local.map((i) => (i.key === key ? { ...i, ...p } : i)) }));
  }

  private pump() {
    if (this.pumping) return;
    this.pumping = (async () => {
      let n = 0;
      const total = () => n + this.queue.length;
      while (this.queue.length && !this.gone) {
        const key = this.queue.shift() as string;
        n++;
        await this.processOne(key, n, total());
      }
    })().finally(() => {
      this.pumping = null;
      if (this.queue.length) this.pump();
    });
  }

  /** One photo: decode, crop screen, encode. One at a time, so a 48 MP photo never shares memory with another. */
  private async processOne(key: string, n: number, total: number) {
    const file = this.files.get(key);
    if (!file) return;
    const trace = emptyTrace();
    const t0 = performance.now();
    this.patch(key, { state: 'processing', error: undefined });
    let working: HTMLCanvasElement | null = null;
    try {
      const dec = await decodeFile(file, this.props.deps, trace);
      try {
        working = makeWorking(dec, trace);
      } finally {
        dec.close();
      }
      this.working = working;
      let crop: CropState = { zoom: 1, cx: 0.5, cy: 0.5 };
      if (!this.autoCentre) {
        this.patch(key, { state: 'cropping' });
        const pick = await this.askCrop(key, working, file.name, n, total);
        if (pick === 'skip') {
          this.dropLocal(key);
          return;
        }
        crop = pick;
      }
      this.patch(key, { state: 'processing' });
      const processed = await encodePhoto(working, crop, this.props.deps, trace);
      const previewUrl = URL.createObjectURL(processed.thumb);
      this.patch(key, { state: 'ready', processed, previewUrl });
      this.props.onTrace?.({ ...trace, file: file.name, ms: Math.round(performance.now() - t0), processed });
      this.files.delete(key);
      const pid = this.props.productId;
      if (pid) void this.uploadItem(key, pid);
    } catch (e) {
      this.props.onTrace?.({ ...trace, file: file.name, ms: Math.round(performance.now() - t0), steps: [...trace.steps, `ERROR ${(e as Error).message}`] });
      this.patch(key, { state: 'failed', failedAt: 'process', error: e instanceof PhotoError ? e.message : "Couldn't prepare this photo. Remove it and try another." });
    } finally {
      releaseCanvas(working);
      this.working = null;
      this.cropResolve = null;
      if (!this.gone) this.setState({ crop: null });
    }
  }

  private askCrop(key: string, working: HTMLCanvasElement, name: string, n: number, total: number) {
    return new Promise<CropState | 'skip'>((resolve) => {
      this.cropResolve = (v) => resolve(v === 'all' ? ({ zoom: 1, cx: 0.5, cy: 0.5 } as CropState) : v);
      this.cropWorking = working;
      this.cropName = name;
      this.setState({ crop: { key, position: total > 1 ? `Photo ${n} of ${total}` : 'Crop photo', hasMore: this.queue.length > 0 } });
    });
  }
  private cropWorking: HTMLCanvasElement | null = null;
  private cropName = '';

  private dropLocal(key: string) {
    this.files.delete(key);
    this.setState((s) => {
      const it = s.local.find((i) => i.key === key);
      if (it?.previewUrl) URL.revokeObjectURL(it.previewUrl);
      return { local: s.local.filter((i) => i.key !== key), selected: s.selected === key ? null : s.selected };
    });
  }

  // ------------------------------------------------------------ upload

  /** Returns true when the photo is saved. The processed blobs are kept on failure, so Retry does not redo the work. */
  private uploadItem(key: string, productId: string): Promise<boolean> {
    const run = async (): Promise<boolean> => {
      const it = this.state.local.find((i) => i.key === key);
      if (!it?.processed) return false;
      this.patch(key, { state: 'uploading', error: undefined });
      try {
        const sort = this.savedImages().length;
        const res = await this.props.store.upload(productId, it.processed, sort);
        if (this.gone) return true;
        this.setState((s) => {
          const gone = s.local.find((i) => i.key === key);
          if (gone?.previewUrl) URL.revokeObjectURL(gone.previewUrl);
          return {
            local: s.local.filter((i) => i.key !== key),
            extra: [...s.extra, { id: res.id, path_thumb: res.path_thumb }],
            selected: s.selected === key ? null : s.selected,
          };
        });
        this.props.onChange?.();
        return true;
      } catch (e) {
        this.patch(key, { state: 'failed', failedAt: 'upload', error: friendly(e) });
        return false;
      }
    };
    const p = this.uploadChain.then(run, run);
    this.uploadChain = p;
    return p;
  }

  private retry(it: LocalItem) {
    if (it.processed && this.props.productId) void this.uploadItem(it.key, this.props.productId);
    else if (it.processed) this.patch(it.key, { state: 'ready', error: undefined });
    else if (this.files.has(it.key)) {
      this.queue.push(it.key);
      this.pump();
    }
  }

  // ------------------------------------------------------------ reorder and delete

  private persistOrder(ids: string[], before: string[]) {
    const pid = this.props.productId;
    if (!pid) return;
    this.setState({ order: ids });
    const run = async () => {
      try {
        await this.props.store.reorder(pid, ids);
        this.props.onChange?.();
      } catch (e) {
        if (!this.gone) this.setState({ order: before });
        this.say(friendly(e).replace('Upload failed', "Couldn't save the new order"), 'error');
      }
    };
    this.reorderChain = this.reorderChain.then(run, run);
  }

  private move(id: string, to: number, persist = true) {
    const saved = this.savedImages();
    const ids = saved.map((i) => i.id);
    const from = ids.indexOf(id);
    if (from >= 0) {
      if (to < 0 || to >= ids.length || to === from) return;
      const next = [...ids];
      next.splice(to, 0, next.splice(from, 1)[0] as string);
      if (persist) this.persistOrder(next, ids);
      else this.setState({ order: next });
      return;
    }
    // Local photos of a product that is not saved yet: the list order is the upload order.
    if (this.props.productId) return;
    this.setState((s) => {
      const f = s.local.findIndex((i) => i.key === id);
      if (f < 0 || to < 0 || to >= s.local.length) return null;
      const next = [...s.local];
      next.splice(to, 0, next.splice(f, 1)[0] as LocalItem);
      return { local: next };
    });
  }

  private deleteSelected = async () => {
    const id = this.state.selected;
    if (!id) return;
    const saved = this.savedImages().find((i) => i.id === id);
    this.setState({ confirmDelete: false, selected: null });
    if (!saved) {
      this.dropLocal(id);
      return;
    }
    this.setState((s) => ({ removed: [...s.removed, id] }));
    try {
      await this.props.store.remove(id);
      this.props.onChange?.();
    } catch (e) {
      if (!this.gone) this.setState((s) => ({ removed: s.removed.filter((x) => x !== id) }));
      this.say(friendly(e).replace('Upload failed', "Couldn't delete the photo"), 'error');
    }
  };

  // ------------------------------------------------------------ dragging (touch and mouse)

  private dragOver(clientX: number, clientY: number, id: string) {
    const tiles = [...(this.base as HTMLElement).querySelectorAll<HTMLElement>('[data-tile]')];
    for (const [idx, t] of tiles.entries()) {
      const r = t.getBoundingClientRect();
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
        if (t.dataset.tile !== id) this.move(id, idx, false);
        return;
      }
    }
  }

  private onTileDown = (e: PointerEvent, id: string, canDrag: boolean) => {
    if (!canDrag || this.state.selected !== id || e.button > 0) return;
    const el = e.currentTarget as HTMLElement;
    const sx = e.clientX;
    const sy = e.clientY;
    const before = this.savedImages().map((i) => i.id);
    let active = false;
    const mv = (ev: PointerEvent) => {
      if (!active && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) {
        active = true;
        this.setState({ dragging: id });
      }
      if (active) this.dragOver(ev.clientX, ev.clientY, id);
    };
    const end = () => {
      el.removeEventListener('pointermove', mv);
      el.removeEventListener('pointerup', end);
      el.removeEventListener('pointercancel', end);
      if (active) {
        this.setState({ dragging: null });
        const now = this.savedImages().map((i) => i.id);
        if (now.join() !== before.join()) this.persistOrder(now, before);
      }
    };
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* capture is a nicety */
    }
    el.addEventListener('pointermove', mv);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  };

  // ------------------------------------------------------------ render

  render() {
    const { store, productId } = this.props;
    const { local, selected, confirmDelete, notice, noticeKind, crop, dragging } = this.state;
    const saved = this.savedImages();
    const count = saved.length + local.length;
    const max = this.max();
    const canAdd = count < max;

    // Tiles in display order.
    type Tile = { id: string; kind: 'saved' | 'local'; local?: LocalItem; src?: string };
    const tiles: Tile[] = [
      ...saved.map((s) => ({ id: s.id, kind: 'saved' as const, src: store.url(s.path_thumb) })),
      ...local.map((l) => ({ id: l.key, kind: 'local' as const, local: l, src: l.previewUrl })),
    ];
    const selTile = tiles.find((t) => t.id === selected);
    const selIndex = selTile ? tiles.indexOf(selTile) : -1;
    const reorderable = (t: Tile) => (t.kind === 'saved' ? !!productId : !productId && t.local?.state === 'ready');
    const failed = local.filter((l) => l.state === 'failed');

    return (
      <div class="pm">
        <div class="pm-grid">
          {tiles.map((t, i) => {
            const l = t.local;
            const isSel = selected === t.id;
            const busy = l && (l.state === 'queued' || l.state === 'processing' || l.state === 'cropping' || l.state === 'uploading');
            const label =
              l?.state === 'queued' ? 'Waiting'
              : l?.state === 'processing' ? 'Getting it ready'
              : l?.state === 'cropping' ? 'Cropping'
              : l?.state === 'uploading' ? 'Uploading'
              : l?.state === 'failed' ? (l.failedAt === 'upload' ? 'Not uploaded' : 'Problem')
              : l?.state === 'ready' ? (productId ? 'Ready' : 'Saves with product')
              : '';
            const bar = l?.state === 'queued' ? 8 : l?.state === 'processing' ? 35 : l?.state === 'cropping' ? 20 : l?.state === 'ready' ? 70 : l?.state === 'uploading' ? 90 : 100;
            return (
              <button
                type="button"
                key={t.id}
                data-tile={t.id}
                class={`pm-tile${isSel ? ' is-selected' : ''}${dragging === t.id ? ' is-dragging' : ''}${l?.state === 'failed' ? ' is-failed' : ''}${isSel && reorderable(t) ? ' can-drag' : ''}`}
                aria-pressed={isSel}
                aria-label={`Photo ${i + 1}${i === 0 ? ', cover' : ''}${label ? `, ${label}` : ''}`}
                onClick={() => this.setState({ selected: isSel ? null : t.id, confirmDelete: false })}
                onPointerDown={(e) => this.onTileDown(e, t.id, reorderable(t))}
              >
                {t.src ? <img src={t.src} width={400} height={400} alt="" draggable={false} /> : <span class="pm-tile__blank" />}
                <span class="pm-tile__no">{i === 0 ? '1 · cover' : String(i + 1)}</span>
                {l && (
                  <span class={`pm-tile__state${l.state === 'failed' ? ' is-bad' : ''}`}>
                    <span class="pm-tile__label">{label}</span>
                    <span class={`pm-bar${l.state === 'uploading' || l.state === 'processing' ? ' is-live' : ''}`} aria-hidden="true">
                      <i style={{ width: `${bar}%` }} />
                    </span>
                  </span>
                )}
                {busy && <span class="pm-sr">{label}</span>}
              </button>
            );
          })}
          {canAdd && (
            <label class="pm-add" for={this.inputId}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
                <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                <circle cx="12" cy="13" r="3.5" />
              </svg>
              <span>{count === 0 ? 'Take photo or pick' : 'Add photo'}</span>
              <input
                id={this.inputId}
                class="pm-file"
                type="file"
                accept="image/*"
                multiple
                onChange={this.onPick}
              />
            </label>
          )}
        </div>

        <p class="pm-help">
          {count} of {max} photos. {tiles.length > 1 ? 'Tap a photo to move or delete it. The first one is the cover. ' : ''}Saved square and small.
        </p>

        {selTile && (
          <div class="pm-tools" role="group" aria-label={`Photo ${selIndex + 1} actions`}>
            {selTile.local?.state === 'failed' ? (
              <>
                {(selTile.local.processed || this.files.has(selTile.id)) && (
                  <button type="button" class="pm-btn pm-btn--solid" onClick={() => this.retry(selTile.local as LocalItem)}>
                    Retry
                  </button>
                )}
                <button type="button" class="pm-btn" onClick={() => this.dropLocal(selTile.id)}>
                  Remove
                </button>
              </>
            ) : confirmDelete ? (
              <>
                <span class="pm-tools__ask">Delete photo {selIndex + 1}?</span>
                <button type="button" class="pm-btn pm-btn--danger" onClick={this.deleteSelected}>
                  Delete
                </button>
                <button type="button" class="pm-btn" onClick={() => this.setState({ confirmDelete: false })}>
                  Keep
                </button>
              </>
            ) : (
              <>
                <button type="button" class="pm-btn" disabled={!reorderable(selTile) || selIndex === 0} onClick={() => this.move(selTile.id, selIndex - 1)}>
                  Earlier
                </button>
                <button
                  type="button"
                  class="pm-btn"
                  disabled={!reorderable(selTile) || selIndex >= (selTile.kind === 'saved' ? saved.length : local.length) - 1}
                  onClick={() => this.move(selTile.id, selTile.kind === 'saved' ? selIndex + 1 : selIndex - saved.length + 1)}
                >
                  Later
                </button>
                <button
                  type="button"
                  class="pm-btn pm-btn--danger-text"
                  disabled={selTile.local && selTile.local.state !== 'ready'}
                  onClick={() => (selTile.kind === 'saved' ? this.setState({ confirmDelete: true }) : this.deleteSelected())}
                >
                  Delete
                </button>
              </>
            )}
          </div>
        )}

        <div class={`pm-notice${noticeKind === 'error' ? ' is-error' : ''}`} role="status" aria-live="polite">
          {notice}
        </div>
        {failed.map((f) => (
          <p key={f.key} class="pm-error" role="alert">
            {f.name}: {f.error}
          </p>
        ))}

        {crop && this.cropWorking && (
          <CropDialog
            key={crop.key}
            working={this.cropWorking}
            name={this.cropName}
            position={crop.position}
            hasMore={crop.hasMore}
            onUse={(c) => this.cropResolve?.(c)}
            onUseAll={(c) => {
              this.autoCentre = true;
              this.cropResolve?.(c);
            }}
            onSkip={() => this.cropResolve?.('skip')}
          />
        )}
      </div>
    );
  }
}

export default PhotoManager;
