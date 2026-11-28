import { useEffect, useRef, useState } from 'preact/hooks';
import { clampCrop, cropRect, MAX_ZOOM, type CropState } from './process';

interface Props {
  working: HTMLCanvasElement;
  name: string;
  /** "Photo 2 of 5" */
  position: string;
  /** More photos waiting behind this one. */
  hasMore: boolean;
  onUse(crop: CropState): void;
  onUseAll(crop: CropState): void;
  onSkip(): void;
}

/**
 * Square 1:1 crop. The square on screen is exactly what gets saved.
 * Drag to move, pinch or slider or +/- to zoom, arrow keys to nudge.
 */
export function CropDialog({ working, name, position, hasMore, onUse, onUseAll, onSkip }: Props) {
  const stage = useRef<HTMLCanvasElement>(null);
  const [crop, setCrop] = useState<CropState>({ zoom: 1, cx: 0.5, cy: 0.5 });
  const cropRef = useRef(crop);
  cropRef.current = crop;
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; zoom: number } | null>(null);
  const [px, setPx] = useState(320);

  const W = working.width;
  const H = working.height;
  const apply = (c: CropState) => setCrop(clampCrop(W, H, c));

  // Size the square to the screen.
  useEffect(() => {
    const fit = () => setPx(Math.max(240, Math.min(480, Math.floor(Math.min(window.innerWidth - 32, window.innerHeight - 330)))));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  // Draw the square.
  useEffect(() => {
    const c = stage.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(px * dpr);
    c.height = Math.round(px * dpr);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingQuality = 'high';
    const r = cropRect(W, H, crop);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(working, r.sx, r.sy, r.side, r.side, 0, 0, c.width, c.height);
  }, [crop, px, working, W, H]);

  // Lock page scroll and make Escape skip.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip();
    };
    window.addEventListener('keydown', key);
    stage.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', key);
    };
  }, []);

  const side = cropRect(W, H, crop).side;
  const soft = side < 600;

  const down = (e: PointerEvent) => {
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* capture is a nicety */
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      gesture.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: cropRef.current.zoom };
    }
  };
  const move = (e: PointerEvent) => {
    const p = pointers.current.get(e.pointerId);
    if (!p) return;
    const c = cropRef.current;
    if (pointers.current.size === 1) {
      // 1 screen px = side / px photo px.
      const r = cropRect(W, H, c);
      const k = r.side / px;
      apply({ ...c, cx: c.cx - ((e.clientX - p.x) * k) / W, cy: c.cy - ((e.clientY - p.y) * k) / H });
    }
    p.x = e.clientX;
    p.y = e.clientY;
    if (pointers.current.size === 2 && gesture.current) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (gesture.current.dist > 0) apply({ ...cropRef.current, zoom: gesture.current.zoom * (d / gesture.current.dist) });
    }
  };
  const up = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId);
    gesture.current = null;
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    apply({ ...cropRef.current, zoom: cropRef.current.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08) });
  };
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [W, H]);

  const keys = (e: KeyboardEvent) => {
    const c = cropRef.current;
    const step = (cropRect(W, H, c).side * 0.05) / 1;
    if (e.key === 'ArrowLeft') apply({ ...c, cx: c.cx - step / W });
    else if (e.key === 'ArrowRight') apply({ ...c, cx: c.cx + step / W });
    else if (e.key === 'ArrowUp') apply({ ...c, cy: c.cy - step / H });
    else if (e.key === 'ArrowDown') apply({ ...c, cy: c.cy + step / H });
    else if (e.key === '+' || e.key === '=') apply({ ...c, zoom: c.zoom * 1.1 });
    else if (e.key === '-') apply({ ...c, zoom: c.zoom / 1.1 });
    else return;
    e.preventDefault();
  };

  return (
    <div class="pm-crop" role="dialog" aria-modal="true" aria-label="Crop photo">
      <header class="pm-crop__bar">
        <span class="pm-crop__title">{position}</span>
        <button type="button" class="pm-crop__skip" onClick={onSkip}>
          Skip this photo
        </button>
      </header>
      <div class="pm-crop__body">
        <canvas
          ref={stage}
          class="pm-crop__stage"
          style={{ width: `${px}px`, height: `${px}px` }}
          tabIndex={0}
          role="img"
          aria-label={`Square crop of ${name}. Drag to move, pinch or use the zoom slider to zoom, arrow keys to nudge.`}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={keys}
        />
        <p class="pm-crop__hint">{soft ? 'Small photo: it may look soft. Zoom out or use a bigger photo.' : 'Drag to move. Pinch or use the slider to zoom.'}</p>
        <label class="pm-crop__zoom">
          <span>Zoom</span>
          <input
            type="range"
            min="1"
            max={MAX_ZOOM}
            step="0.01"
            value={crop.zoom}
            onInput={(e) => apply({ ...crop, zoom: Number((e.currentTarget as HTMLInputElement).value) })}
          />
        </label>
      </div>
      <footer class="pm-crop__actions">
        <button type="button" class="pm-btn pm-btn--solid" onClick={() => onUse(crop)}>
          Use photo
        </button>
        {hasMore && (
          <button type="button" class="pm-btn" onClick={() => onUseAll(crop)}>
            Centre-crop all the rest
          </button>
        )}
      </footer>
    </div>
  );
}
