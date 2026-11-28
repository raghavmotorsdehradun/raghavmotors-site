/**
 * Demo enquiries: in memory, all SAMPLE. The names, numbers and messages are made up for judging the
 * screen (the 9000000000 numbers are not real). Nothing is saved; a reload puts everything back.
 */
import { AppError } from './errors';
import { searchParts } from './enquiries-lib';
import type { AdminData, EnquiryQuery, EnquiryRow, EnquiryStatus, EnquiryType } from './types';

const PAGE = 50;
const wait = (ms = 90) => new Promise((r) => setTimeout(r, ms));
const ago = (mins: number) => new Date(Date.now() - mins * 60_000).toISOString();
const plus90 = (iso: string) => new Date(new Date(iso).getTime() + 90 * 86_400_000).toISOString();

/** A grey SAMPLE placeholder picture standing in for a customer photo. */
const samplePhoto = (n: number) =>
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450"><rect width="600" height="450" fill="#d9d9d6"/><path d="M0 450L170 250l110 110 90-80 230 170z" fill="#bdbdb8"/><text x="300" y="215" font-family="Arial" font-size="40" font-weight="700" text-anchor="middle" fill="#3a3a3a">SAMPLE PHOTO ${n}</text></svg>`,
  );

interface Seed { id: string; type: EnquiryType; status: EnquiryStatus; name: string; phone: string; email?: string; message?: string; car?: [string, string, string]; code?: string; pname?: string; locUrl?: string; locText?: string; battery?: string; photos?: number; mins: number; note?: string; offers?: boolean; src: string }

const SEEDS: Seed[] = [
  { id: '1e8a40c2-3b7d-4c1e-9a52-0d6f1b2c3a01', type: 'part_request', status: 'new', name: 'Amit Verma (SAMPLE)', phone: '9000000001', email: 'amit.sample@example.com', message: 'Rear wiper motor for my Swift. The old one makes a grinding noise. Photos attached.', car: ['Maruti Suzuki', 'Swift', '2016'], photos: 2, mins: 12, src: 'part_request_form' },
  { id: '2b9c51d3-4c8e-4d2f-8b63-1e7a2c3d4b02', type: 'jump_start', status: 'new', name: 'Neha Rawat (SAMPLE)', phone: '9000000002', car: ['Hyundai', 'i20', '2019'], locUrl: 'https://www.google.com/maps?q=30.32440,78.04190', locText: 'Near the clock tower, parked on the left', battery: 'Amaron 35Ah, 3 years old', mins: 55, src: 'jump_start_form' },
  { id: '3c0d62e4-5d9f-4e30-9c74-2f8b3d4e5c03', type: 'part_request', status: 'contacted', name: 'Rakesh Bisht (SAMPLE)', phone: '9000000003', email: 'rakesh.sample@example.com', message: 'Front brake pads and discs for Innova Crysta 2018, both sides. Need genuine if possible. Also want to know about a good battery for it.', car: ['Toyota', 'Innova Crysta', '2018'], photos: 5, mins: 60 * 20, note: 'Called on the morning. Wants genuine pads, will visit Saturday.', src: 'part_request_form' },
  { id: '4d1e73f5-6ea0-4f41-8d85-309c4e5f6d04', type: 'workshop', status: 'new', name: 'Sandeep Negi (SAMPLE)', phone: '9000000004', message: 'Looking for a workshop near Rajpur Road for a full service and AC check.', car: ['Honda', 'City', '2014'], mins: 60 * 26, src: 'workshops_form' },
  { id: '5e2f8406-7fb1-4052-9e96-41ad5f607e05', type: 'product', status: 'closed', name: 'Priya Thapa (SAMPLE)', phone: '9000000005', message: 'Is this fog lamp set available for a Creta?', code: 'RM-SAMPLE-1', pname: 'SAMPLE fog lamp set', car: ['Hyundai', 'Creta', '2020'], mins: 60 * 24 * 6, note: 'Answered on WhatsApp.', src: 'product_page' },
  { id: '6f309517-80c2-4163-8fa7-52be60718f06', type: 'part_request', status: 'new', name: '=HYPERLINK("http://example.invalid","click") (SAMPLE test of a formula-like name)', phone: '9000000006', message: '+Needs a clutch plate. This row has a name that starts with an equals sign so the CSV escape can be checked.', car: ['Tata', 'Nexon', '2021'], mins: 60 * 24 * 9, src: 'part_request_form' },
  { id: '7a41a628-91d3-4274-80b8-63cf71829a07', type: 'other', status: 'contacted', name: 'Devendra Singh Rawat Kandari with a very long name to test wrapping (SAMPLE)', phone: '9000000007', email: 'a.very.long.sample.email.address.for.testing@example-sample-domain.invalid', message: 'Do you have seat covers and floor mats? Which brands? '.repeat(6), mins: 60 * 24 * 12, src: 'form' },
  { id: '8b52b739-a2e4-4385-91c9-74d08293ab08', type: 'part_request', status: 'closed', name: 'Mohit Joshi (SAMPLE)', phone: '9000000008', message: 'Headlight assembly, left side, for a Bolero.', car: ['Mahindra', 'Bolero', '2012'], photos: 1, mins: 60 * 24 * 40, note: 'Bought in the shop.', src: 'part_request_form' },
];

function toRow(s: Seed): EnquiryRow {
  const created = ago(s.mins);
  const n = s.photos ?? 0;
  return {
    id: s.id, type: s.type, status: s.status, name: s.name, phone: s.phone, email: s.email ?? null, message: s.message ?? null,
    car_make: s.car?.[0] ?? null, car_model: s.car?.[1] ?? null, car_year: s.car?.[2] ?? null,
    product_id: null, product_code: s.code ?? null, product_name: s.pname ?? null,
    location_url: s.locUrl ?? null, location_text: s.locText ?? null, battery_details: s.battery ?? null,
    offers_ok: true, page_path: s.type === 'jump_start' ? '/jump-start' : '/request', source: s.src, admin_note: s.note ?? null,
    created_at: created, updated_at: created,
    photo_paths: Array.from({ length: n }, (_, i) => `sample/${s.id}/${i + 1}.webp`), photo_count: n, photos_expire_at: plus90(created),
  };
}

export function makeDemoEnquiries(): AdminData['enquiries'] {
  const rows: EnquiryRow[] = SEEDS.map(toRow).sort((a, b) => b.created_at.localeCompare(a.created_at));

  const match = (q: Omit<EnquiryQuery, 'page'>) => {
    const { text, digits } = searchParts(q.search);
    return rows.filter((r) =>
      (!q.status || r.status === q.status) && (!q.type || r.type === q.type) && (!q.offersOnly || r.offers_ok) &&
      (!text && !digits ? true : (text && r.name.toLowerCase().includes(text.toLowerCase())) || (digits && r.phone.includes(digits))),
    );
  };

  return {
    async list(q) {
      await wait();
      const all = match(q);
      const slice = all.slice(q.page * PAGE, q.page * PAGE + PAGE);
      return { rows: slice.map((r) => ({ ...r })), total: all.length, hasMore: (q.page + 1) * PAGE < all.length };
    },
    async get(id) {
      await wait(60);
      const r = rows.find((x) => x.id === id);
      if (!r) throw new AppError('notfound', 'That enquiry no longer exists.', 'PGRST116');
      return { ...r };
    },
    async photoUrls(paths) { await wait(60); return paths.map((p) => samplePhoto(Number(p.match(/(\d+)\.\w+$/)?.[1] ?? 1))); },
    async update(id, v) {
      await wait();
      const r = rows.find((x) => x.id === id);
      if (!r) throw new AppError('notfound', 'That enquiry no longer exists.', 'PGRST116');
      r.status = v.status; r.admin_note = v.admin_note; r.updated_at = new Date().toISOString();
    },
    async remove(id) {
      await wait();
      const i = rows.findIndex((x) => x.id === id);
      if (i >= 0) rows.splice(i, 1);
    },
    async newCount() { return rows.filter((r) => r.status === 'new').length; },
    async exportRows(q) { await wait(); return match(q).map((r) => ({ ...r })); },
  };
}
