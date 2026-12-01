/**
 * Product specs: a flat JSON object per product ({ warranty: "36 months", voltage: "12 V", ... }).
 * Any key can appear. Known keys get a label and a place in the order below; unknown keys are shown
 * after them with a label made from the key ("cold_cranking" -> "Cold cranking"). Empty fields are skipped.
 */
import type { ProductSpecs } from './data/types';

const LABELS: [key: string, label: string][] = [
  ['range', 'Range'],
  ['type', 'Type'],
  ['model', 'Battery model'],
  ['capacity', 'Capacity'],
  ['voltage', 'Voltage'],
  ['cold_cranking', 'Cold cranking (CCA)'],
  ['battery_size', 'Battery size'],
  ['terminal', 'Terminal layout'],
  ['viscosity', 'Grade (viscosity)'],
  ['oil_type', 'Oil type'],
  ['grade', 'Grade'],
  ['api', 'API'],
  ['acea', 'ACEA'],
  ['ilsac', 'ILSAC'],
  ['jaso', 'JASO'],
  ['for_engines', 'For engines'],
  ['bulb_type', 'Bulb type'],
  ['use', 'Use'],
  ['technology', 'Technology'],
  ['base', 'Base'],
  ['power', 'Power'],
  ['colour_temperature', 'Colour temperature'],
  ['light_output', 'Light output'],
  ['life', 'Rated life'],
  ['colour', 'Colour'],
  ['levelling_motor', 'Levelling motor'],
  ['horn_type', 'Horn type'],
  ['tone', 'Tone'],
  ['sound_level', 'Sound level'],
  ['plug_type', 'Plug type'],
  ['electrode', 'Electrode'],
  ['profile', 'Profile'],
  ['ribs', 'Ribs'],
  ['length', 'Length'],
  ['size', 'Size'],
  ['position', 'Position'],
  ['damper', 'Damper'],
  ['diameter', 'Diameter'],
  ['current', 'Current'],
  ['width', 'Width'],
  ['height', 'Height'],
  ['thickness', 'Thickness'],
  ['dimensions', 'Dimensions'],
  ['weight', 'Weight'],
  ['contents', 'In the box'],
  ['pieces', 'Pieces'],
  ['approvals', 'Maker approvals'],
  ['warranty', 'Warranty'],
];
const ORDER = new Map(LABELS.map(([k], i) => [k, i]));
const LABEL = new Map(LABELS);

function labelFor(key: string): string {
  const known = LABEL.get(key);
  if (known) return known;
  const words = key.replace(/[_-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Keys whose value is a number with a unit; the unit is spaced and cased the same way everywhere ("68 Ah", "12 V", "300 mm"). */
const UNIT_KEYS = new Set(['capacity', 'power', 'voltage', 'current', 'cold_cranking', 'length', 'width', 'height', 'thickness', 'diameter', 'dimensions', 'size', 'weight']);
function tidy(key: string, v: string): string {
  if (!UNIT_KEYS.has(key)) return v;
  return v
    .replace(/(\d(?:\.\d+)?)\s*ah\b/gi, '$1 Ah')
    .replace(/(\d(?:\.\d+)?)\s*([vw])\b/gi, (_m, n: string, u: string) => `${n} ${u.toUpperCase()}`)
    .replace(/(\d(?:\.\d+)?)\s*(mm|cm|kg|ml)\b/gi, (_m, n: string, u: string) => `${n} ${u.toLowerCase()}`);
}

/** What tells similar parts apart, most useful first. At most two short ones join into the second line of a tile. */
const KEY_SPEC_ORDER = ['capacity', 'viscosity', 'position', 'size', 'length', 'power', 'bulb_type', 'profile', 'dimensions'];
export function keySpecOf(specs: ProductSpecs | null | undefined): string | null {
  if (!specs) return null;
  const out: string[] = [];
  for (const k of KEY_SPEC_ORDER) {
    const raw = specs[k];
    const v = raw === null || raw === undefined ? '' : tidy(k, String(raw).trim());
    if (v && v.length <= 22 && !out.includes(v)) out.push(v);
    if (out.length === 2) break;
  }
  return out.length ? out.join(' · ') : null;
}

/** Rows to print, in display order, without empty fields. */
export function specRows(specs: ProductSpecs | null | undefined): { key: string; label: string; value: string }[] {
  if (!specs) return [];
  return Object.entries(specs)
    .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
    .map(([key, v]) => ({ key, label: labelFor(key), value: tidy(key, String(v).trim()) }))
    .sort((a, b) => (ORDER.get(a.key) ?? 999) - (ORDER.get(b.key) ?? 999));
}
