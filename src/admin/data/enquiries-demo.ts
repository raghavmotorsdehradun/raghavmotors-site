/**
 * Demo leads: in memory, all SAMPLE. Names are "Sample Customer N", phones are 98000000NN (not real
 * numbers), emails end in .invalid. Nothing is saved; a reload puts everything back.
 */
import { AppError } from './errors';
import {
  PAGE, addDays, personKey, sinceOf, searchParts, todayIst,
  type EnquiryStatus, type EnquiryType, type LeadFilters, type LeadRow, type LeadsApi, type MostAskedRow, type PersonRow, type SavedReply,
} from './enquiries-lib';

const wait = (ms = 80) => new Promise((r) => setTimeout(r, ms));
const ago = (mins: number) => new Date(Date.now() - mins * 60_000).toISOString();
const H = 60, D = 1440;

const samplePhoto = (n: number) =>
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450"><rect width="600" height="450" fill="#242428"/><path d="M0 450L170 250l110 110 90-80 230 170z" fill="#1b1b1e"/><text x="300" y="225" font-family="Arial" font-size="38" font-weight="700" text-anchor="middle" fill="#a19e96">SAMPLE PHOTO ${n}</text></svg>`,
  );

interface Seed {
  t: EnquiryType; st?: EnquiryStatus; who: number; mins: number;
  name?: boolean; phone?: boolean; email?: boolean;
  ref?: string; pname?: string; msg?: string; car?: [string, string, string]; loc?: string; locText?: string; battery?: string; photos?: number; note?: string; src?: string; suspect?: boolean;
  /** Follow-up day as an offset from today (negative = overdue). */
  fu?: number;
}
const P = (who: number) => `98000000${String(who).padStart(2, '0')}`;

// `who` picks the person (phone 98000000NN, email sample-customer-N@example.invalid). Several people ask more than once.
const SEEDS: Seed[] = [
  { t: 'product', who: 1, mins: 9, name: true, phone: true, ref: 'sample-front-brake-pad-set', pname: 'SAMPLE Front Brake Pad Set', fu: 0 },
  { t: 'product', who: 2, mins: 40, phone: true, ref: 'sample-oil-filter', pname: 'SAMPLE Oil Filter' },
  { t: 'product', who: 3, mins: 95, email: true, ref: 'sample-wiper-blade-set', pname: 'SAMPLE Wiper Blade Set' },
  { t: 'part_request', who: 4, mins: 3 * H, name: true, phone: true, email: true, msg: 'Rear wiper motor for my Swift. The old one makes a grinding noise.', car: ['Maruti Suzuki', 'Swift', '2016'], photos: 2, src: 'part_request_form', fu: -2 },
  { t: 'jump_start', who: 5, mins: 5 * H, name: true, phone: true, loc: 'https://www.google.com/maps?q=30.32440,78.04190', locText: 'Near the clock tower, parked on the left', battery: 'Amaron 35Ah, 3 years old', car: ['Hyundai', 'i20', '2019'], src: 'jump_start_form' },
  { t: 'product', who: 6, st: 'contacted', mins: 20 * H, name: true, email: true, ref: 'sample-car-battery', pname: 'SAMPLE Car Battery 12V', note: 'Mailed the shop address.', fu: 3 },
  { t: 'product', who: 7, mins: 26 * H, name: true, phone: true, email: true, ref: 'sample-fog-lamp-set', pname: 'SAMPLE Fog Lamp Set' },
  { t: 'workshop', who: 8, st: 'contacted', mins: 30 * H, name: true, phone: true, msg: 'Looking for a workshop near Rajpur Road for a full service and AC check.', car: ['Honda', 'City', '2014'], note: 'Called. Will visit on Saturday.', src: 'workshops_form', fu: -1 },
  { t: 'product', who: 4, mins: 2 * D, name: true, phone: true, ref: 'sample-front-brake-pad-set', pname: 'SAMPLE Front Brake Pad Set' },
  { t: 'product', who: 9, st: 'closed', mins: 2 * D + 4 * H, phone: true, ref: 'sample-oil-filter', pname: 'SAMPLE Oil Filter', note: 'Bought in the shop.' },
  { t: 'part_request', who: 10, st: 'contacted', mins: 3 * D, name: true, phone: true, msg: 'Front brake pads and discs for Innova Crysta 2018, both sides. Genuine if possible.', car: ['Toyota', 'Innova Crysta', '2018'], photos: 4, note: 'Wants genuine pads.', src: 'part_request_form', fu: 7 },
  { t: 'product', who: 11, mins: 3 * D + 2 * H, email: true, ref: 'sample-wiper-blade-set', pname: 'SAMPLE Wiper Blade Set' },
  { t: 'product', who: 12, mins: 4 * D, name: true, phone: true, ref: 'sample-car-battery', pname: 'SAMPLE Car Battery 12V' },
  { t: 'jump_start', who: 13, st: 'closed', mins: 4 * D + 6 * H, name: true, phone: true, locText: 'Hotel parking, Rajpur Road', car: ['Maruti Suzuki', 'Alto', '2012'], battery: 'Not sure', note: 'Helped at 11 pm.', src: 'jump_start_form' },
  { t: 'product', who: 14, mins: 5 * D, name: true, phone: true, email: true, ref: 'sample-fog-lamp-set', pname: 'SAMPLE Fog Lamp Set' },
  { t: 'other', who: 15, mins: 6 * D, name: true, phone: true, msg: 'Do you have seat covers and floor mats? Which brands?', src: 'form' },
  { t: 'part_request', who: 16, mins: 7 * D, name: true, phone: true, email: true, msg: 'Headlight assembly, left side, for a Bolero.', car: ['Mahindra', 'Bolero', '2012'], photos: 1, src: 'part_request_form' },
  { t: 'product', who: 17, mins: 8 * D, email: true, ref: 'sample-oil-filter', pname: 'SAMPLE Oil Filter' },
  { t: 'workshop', who: 18, mins: 9 * D, name: true, phone: true, msg: 'Wheel alignment and balancing.', car: ['Tata', 'Nexon', '2021'], src: 'workshops_form' },
  { t: 'product', who: 19, st: 'closed', mins: 12 * D, name: true, phone: true, ref: 'sample-wiper-blade-set', pname: 'SAMPLE Wiper Blade Set' },
  { t: 'product', who: 20, mins: 14 * D, phone: true, email: true, ref: 'sample-car-battery', pname: 'SAMPLE Car Battery 12V' },
  { t: 'part_request', who: 21, mins: 20 * D, name: true, phone: true, msg: '+Needs a clutch plate. (A sample row whose text starts with a plus sign, to check the CSV.)', car: ['Maruti Suzuki', 'Ertiga', '2018'], src: 'part_request_form' },
  { t: 'product', who: 22, st: 'contacted', mins: 25 * D, name: true, email: true, ref: 'sample-fog-lamp-set', pname: 'SAMPLE Fog Lamp Set' },
  { t: 'jump_start', who: 23, mins: 33 * D, name: true, phone: true, locText: 'Near the railway station', car: ['Hyundai', 'Creta', '2020'], src: 'jump_start_form' },
  { t: 'other', who: 24, mins: 40 * D, name: true, phone: true, email: true, msg: 'Is there a delivery to Mussoorie? ' + 'This is a long sample message to check wrapping. '.repeat(3), src: 'form' },
  { t: 'product', who: 26, mins: 50 * H, phone: true, ref: 'sample-oil-filter', pname: 'SAMPLE Oil Filter', suspect: true },
  { t: 'other', who: 27, mins: 70 * H, name: true, phone: true, msg: 'SAMPLE suspected spam row.', src: 'form', suspect: true },
  { t: 'product', who: 25, mins: 55 * D, name: true, phone: true, ref: 'sample-front-brake-pad-set', pname: 'SAMPLE Front Brake Pad Set' },
];

const uuid = (n: number) => `1e000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function build(): LeadRow[] {
  const today = todayIst();
  return SEEDS.map((s, i) => {
    const created = ago(s.mins);
    const photos = s.photos ?? 0;
    return {
      id: uuid(i + 1), type: s.t, status: s.st ?? 'new',
      name: s.name ? `Sample Customer ${s.who}` : null,
      phone: s.phone ? P(s.who) : null,
      email: s.email ? `sample-customer-${s.who}@example.invalid` : null,
      message: s.msg ?? null,
      car_make: s.car?.[0] ?? null, car_model: s.car?.[1] ?? null, car_year: s.car?.[2] ?? null,
      product_id: null, product_code: null, product_name: s.pname ?? null, product_ref: s.ref ?? null,
      location_url: s.loc ?? null, location_text: s.locText ?? null, battery_details: s.battery ?? null,
      offers_ok: true, page_path: s.ref ? `/part/${s.ref}` : s.t === 'workshop' ? '/workshops' : s.t === 'jump_start' ? '/jump-start' : '/request',
      source: s.src ?? 'product_price', admin_note: s.note ?? null, created_at: created, updated_at: created,
      photo_paths: Array.from({ length: photos }, (_, k) => `demo/${uuid(i + 1)}/${k + 1}.webp`), photo_count: photos, suspect: s.suspect ?? false,
      follow_up_at: s.fu === undefined ? null : addDays(today, s.fu),
      photos_expire_at: new Date(new Date(created).getTime() + 90 * 86_400_000).toISOString(),
    } satisfies LeadRow;
  });
}

let ROWS: LeadRow[] = build();

const matchText = (hay: (string | null)[], f: LeadFilters) => {
  const { text, digits } = searchParts(f.search);
  if (!text && !digits) return true;
  const h = hay.filter(Boolean).join(' ').toLowerCase();
  return (!!text && h.includes(text.toLowerCase())) || (!!digits && (hay[1] ?? '').includes(digits));
};

function people(f: LeadFilters): PersonRow[] {
  const phoneByEmail = new Map<string, string>();
  for (const r of ROWS) if (r.email && r.phone) phoneByEmail.set(r.email, r.phone);
  const groups = new Map<string, LeadRow[]>();
  for (const r of [...ROWS].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
    const k = personKey(r, phoneByEmail);
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(r);
  }
  const since = sinceOf(f.range);
  const out: PersonRow[] = [];
  for (const [k, rs] of groups) {
    const first = <K extends keyof LeadRow>(key: K) => rs.find((r) => r[key] != null)?.[key] as LeadRow[K] | undefined;
    const asked = (r: LeadRow) => r.product_name ?? (r.message ? r.message.slice(0, 120) : null);
    const p: PersonRow = {
      person_key: k, name: first('name') ?? null, phone: first('phone') ?? null, email: first('email') ?? null,
      enquiry_count: rs.length, new_count: rs.filter((r) => r.status === 'new').length,
      first_seen: rs[rs.length - 1]!.created_at, last_seen: rs[0]!.created_at,
      last_status: rs[0]!.status, last_type: rs[0]!.type, last_asked: asked(rs[0]!),
      all_asked: [...new Set(rs.map(asked).filter(Boolean))].join(' | '),
      types: [...new Set(rs.map((r) => r.type))].sort(), offers_ok: rs.some((r) => r.offers_ok), suspect: rs.every((r) => r.suspect),
      next_follow_up: rs.filter((r) => r.status !== 'closed' && r.follow_up_at).map((r) => r.follow_up_at!).sort()[0] ?? null,
    };
    if (!f.showSuspect && p.suspect) continue;
    if (f.status && p.last_status !== f.status) continue;
    if (f.type && !p.types.includes(f.type)) continue;
    if (since && p.last_seen < since) continue;
    if (f.dueOnly && !(p.next_follow_up && p.next_follow_up <= todayIst())) continue;
    if (!matchText([p.name, p.phone, p.email, p.all_asked], f)) continue;
    out.push(p);
  }
  return out.sort((a, b) => b.last_seen.localeCompare(a.last_seen));
}

function enquiries(f: LeadFilters): LeadRow[] {
  const since = sinceOf(f.range);
  return ROWS.filter((r) => {
    if (!f.showSuspect && r.suspect) return false;
    if (f.status && r.status !== f.status) return false;
    if (f.type && r.type !== f.type) return false;
    if (since && r.created_at < since) return false;
    if (f.dueOnly && !(r.status !== 'closed' && r.follow_up_at && r.follow_up_at <= todayIst())) return false;
    if (f.person && !((f.person.phone && r.phone === f.person.phone) || (f.person.email && r.email === f.person.email))) return false;
    return matchText([r.name, r.phone, r.email, r.product_name, r.message], f);
  }).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

const page = <T,>(all: T[], n: number) => ({ rows: all.slice(n * PAGE, n * PAGE + PAGE), total: all.length, hasMore: (n + 1) * PAGE < all.length });

let REPLIES: SavedReply[] = [
  { id: '5e000000-0000-4000-8000-000000000001', title: 'Price and availability', body: 'Hi {name}, thanks for asking about {part}. ', sort_order: 1 },
  { id: '5e000000-0000-4000-8000-000000000002', title: 'Ready for pickup', body: 'Hi {name}, your {part} is ready at Raghav Motors, 87 Rajpur Road, Dilaram Bazaar. We are open 10 AM to 8 PM, all 7 days.', sort_order: 2 },
  { id: '5e000000-0000-4000-8000-000000000003', title: 'Need car details', body: "Hi {name}, to find the right {part}, please send your car's make, model, year and fuel type, or a photo of the RC.", sort_order: 3 },
];

/** Real catalogue products (slug, name), set by the screens so the sample "most asked" rows link to products that exist. */
let SEEDED: { slug: string; name: string }[] = [];

export function makeDemoLeads(): LeadsApi {
  return {
    async people(f, n) { await wait(); return page(people(f), n); },
    async enquiries(f, n) { await wait(); return page(enquiries(f), n); },
    async get(id) {
      await wait();
      const r = ROWS.find((x) => x.id === id);
      if (!r) throw new AppError('notfound', 'That lead no longer exists.', 'PGRST116');
      return { ...r };
    },
    async photoUrls(paths) { await wait(); return paths.map((p) => samplePhoto(Number(/(\d)\.webp$/.exec(p)?.[1] ?? 1))); },
    async update(id, v) {
      await wait();
      ROWS = ROWS.map((r) => (r.id === id ? { ...r, status: v.status, admin_note: v.admin_note, follow_up_at: v.follow_up_at === undefined ? r.follow_up_at : v.follow_up_at, updated_at: new Date().toISOString() } : r));
    },
    async followUps() {
      await wait();
      const today = todayIst();
      return ROWS.filter((r) => r.status !== 'closed' && !r.suspect && r.follow_up_at && r.follow_up_at <= today)
        .sort((a, b) => a.follow_up_at!.localeCompare(b.follow_up_at!)).slice(0, 50);
    },
    replies: {
      async list() { await wait(40); return [...REPLIES].sort((a, b) => a.sort_order - b.sort_order); },
      async save(r) {
        await wait();
        const row: SavedReply = { id: r.id ?? crypto.randomUUID(), title: r.title, body: r.body, sort_order: r.sort_order };
        REPLIES = REPLIES.some((x) => x.id === row.id) ? REPLIES.map((x) => (x.id === row.id ? row : x)) : [...REPLIES, row];
        return row;
      },
      async remove(id) { await wait(); REPLIES = REPLIES.filter((x) => x.id !== id); },
    },
    demoSeed(products) { SEEDED = products.map((p) => ({ slug: p.slug, name: p.name })); },
    async mostAsked(since) {
      await wait();
      const days = Math.max(1, (Date.now() - new Date(since).getTime()) / 86_400_000);
      const counts = [14, 11, 9, 7, 6, 4, 3, 2];
      const out: MostAskedRow[] = SEEDED.slice(0, counts.length).map((p, i) => {
        const asks = days > 3650 ? counts[i]! : Math.max(1, Math.round(counts[i]! * Math.min(1, days / 90)));
        return { product_ref: p.slug, product_name: p.name, asks, people: Math.max(1, asks - 2), last_at: ago(3 * H * (i + 1)) };
      });
      return out.sort((a, b) => b.asks - a.asks);
    },
    async partRequests(since) {
      await wait();
      return ROWS.filter((r) => r.type === 'part_request' && !r.suspect && r.created_at >= since).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 100);
    },
    async remove(id) { await wait(); ROWS = ROWS.filter((r) => r.id !== id); },
    async newCount() { return ROWS.filter((r) => r.status === 'new' && !r.suspect).length; },
    async suspectCount() { return people({ search: '', type: '', status: '', range: 'all', showSuspect: true }).filter((p) => p.suspect).length; },
    async exportPeople(f) { await wait(); return people(f); },
  };
}
