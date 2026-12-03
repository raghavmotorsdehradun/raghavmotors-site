import { useMemo, useState } from 'preact/hooks';
import type { AdminCatalogue } from '../../store/types';
import { ChipsInput, Field, PickButton, PickerSheet, Seg } from './controls';
import { siteName, SITE_NAME_MAX, type Draft } from './model';

interface Props {
  d: Draft;
  set: (p: Partial<Draft>) => void;
  catalogue: AdminCatalogue;
  extraBrands: string[];
  addBrand: (name: string) => Promise<void>;
  errors: { name?: string; categoryId?: string };
}

export function Basics({ d, set, catalogue, extraBrands, addBrand, errors }: Props) {
  const [sheet, setSheet] = useState<null | 'brand' | 'cat' | 'sub'>(null);
  const brands = useMemo(() => {
    const all = new Set([...catalogue.brands, ...extraBrands]);
    if (d.brand) all.add(d.brand);
    return [...all].sort((a, b) => a.localeCompare(b));
  }, [catalogue.brands, extraBrands, d.brand]);

  const sub = catalogue.categories.find((c) => c.id === d.categoryId) ?? null;
  const topId = sub?.parentId ?? null;
    const tops = catalogue.categories.filter((c) => !c.parentId);
  const [pickedTop, setPickedTop] = useState<string | null>(null);
  const topShown = pickedTop ?? topId;
  const subsShown = catalogue.categories.filter((c) => c.parentId === topShown);
  const topObj = catalogue.categories.find((c) => c.id === topShown) ?? null;

  const preview = siteName(d.brand, d.name);
  const len = d.description.length;

  return (
    <div class="pe-stack">
      <Field label="Brand" id="pe-brand">
        <PickButton id="pe-brand" value={d.brand} placeholder="Pick or add a brand" onClick={() => setSheet('brand')} />
      </Field>

      <Field label="Name" id="pe-name" error={errors.name} hint={undefined}>
        <input id="pe-name" type="text" value={d.name} autocomplete="off" autocapitalize="words" enterkeyhint="next" aria-invalid={!!errors.name} onInput={(e) => set({ name: (e.target as HTMLInputElement).value })} />
        <div class={'pe-preview' + (preview.length > SITE_NAME_MAX ? ' is-long' : '')}>
          <span>On the site:</span> <strong>{preview || 'Brand and name'}</strong>
        </div>
      </Field>

      <div class="pe-grid2">
        <Field label="Category" id="pe-cat" error={errors.categoryId && !topShown ? errors.categoryId : null}>
          <PickButton id="pe-cat" value={topObj?.name ?? null} placeholder="Pick a category" invalid={!!errors.categoryId && !topShown} onClick={() => setSheet('cat')} />
        </Field>
        <Field label="Subcategory" id="pe-sub" error={errors.categoryId && topShown ? errors.categoryId : null}>
          <PickButton id="pe-sub" value={sub?.name ?? null} placeholder={topShown ? 'Pick a subcategory' : 'Pick a category first'} invalid={!!errors.categoryId && !!topShown} onClick={() => setSheet(topShown ? 'sub' : 'cat')} />
        </Field>
      </div>

      <div class="pe-grid2">
        <Field label="Part number" id="pe-pn">
          <input id="pe-pn" type="text" value={d.partNumber} autocomplete="off" autocapitalize="characters" spellcheck={false} enterkeyhint="next" class="pe-mono" onInput={(e) => set({ partNumber: (e.target as HTMLInputElement).value })} />
        </Field>
        <Field label="Pack size (if only one)" id="pe-pack" hint="For example 1 L">
          <input id="pe-pack" type="text" value={d.packLabel} autocomplete="off" enterkeyhint="next" onInput={(e) => set({ packLabel: (e.target as HTMLInputElement).value })} />
        </Field>
      </div>

      <Field label="Other part numbers" id="pe-alt" hint="Type one and press Add, or paste a list.">
        <ChipsInput id="pe-alt" values={d.altPartNumbers} onChange={(v) => set({ altPartNumbers: v })} placeholder="Another part number" />
      </Field>

      <Field label="Stock" id="pe-stock">
        <Seg label="Stock" value={d.stock} onChange={(v) => set({ stock: v })} options={[{ value: 'in_stock', label: 'In stock' }, { value: 'on_order', label: 'Available on order' }]} />
      </Field>

      <Field label="Short description" id="pe-desc" right={<span class={'pe-count' + (len > 400 ? ' is-over' : '')}>{len}/400</span>}>
        <textarea id="pe-desc" rows={4} maxLength={400} value={d.description} enterkeyhint="done" onInput={(e) => set({ description: (e.target as HTMLTextAreaElement).value })} />
      </Field>

      {sheet === 'brand' && (
        <PickerSheet
          title="Brand" items={brands.map((b) => ({ value: b, label: b }))} value={d.brand} searchLabel="Search or type a new brand"
          onClose={() => setSheet(null)}
          onPick={(v) => { set({ brand: v }); setSheet(null); }}
          add={{ label: (q) => `Add brand “${q}”`, run: async (q) => { await addBrand(q); set({ brand: q }); setSheet(null); } }}
        />
      )}
      {sheet === 'cat' && (
        <PickerSheet
          title="Category" items={tops.map((c) => ({ value: c.id, label: c.name, tag: c.hidden ? 'Hidden' : undefined }))} value={topShown}
          onClose={() => setSheet(null)}
          onPick={(v) => {
            setPickedTop(v);
            if (v === topId && d.categoryId) { setSheet(null); return; }
            // A different category: the old subcategory no longer fits. Ask for a new one.
            set({ categoryId: '' });
            setSheet('sub');
          }}
        />
      )}
      {sheet === 'sub' && (
        <PickerSheet
          title={topObj ? `${topObj.name}: subcategory` : 'Subcategory'}
          items={subsShown.map((c) => ({ value: c.id, label: c.name, tag: c.hidden ? 'Hidden' : undefined }))} value={d.categoryId}
          onClose={() => setSheet(null)}
          onPick={(v) => { set({ categoryId: v }); setPickedTop(null); setSheet(null); }}
          empty="No subcategories here yet. Add one in More, Categories."
        />
      )}
    </div>
  );
}
