/** Real enquiries calls (docs/data-contract.md 13.7). Admins only: RLS refuses everyone else. */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../lib/database.types';
import { AppError, MSG, run, toAppError } from './errors';
import { searchParts } from './enquiries-lib';
import type { AdminData, EnquiryQuery, EnquiryRow } from './types';

export const ENQ_PAGE = 50;

export function makeEnquiries(sb: SupabaseClient<Database>): AdminData['enquiries'] {
  function filtered(q: Omit<EnquiryQuery, 'page'>, from: number, to: number, count = false) {
    let r = sb.from('admin_enquiry_list').select('*', count ? { count: 'exact' } : undefined).order('created_at', { ascending: false }).range(from, to);
    if (q.status) r = r.eq('status', q.status);
    if (q.type) r = r.eq('type', q.type);
    if (q.offersOnly) r = r.eq('offers_ok', true);
    const { text, digits } = searchParts(q.search);
    const ors = [text && `name.ilike.*${text}*`, digits && `phone.like.*${digits}*`].filter(Boolean);
    if (ors.length) r = r.or(ors.join(','));
    return r;
  }

  return {
    async list(q) {
      const res = await filtered(q, q.page * ENQ_PAGE, q.page * ENQ_PAGE + ENQ_PAGE - 1, true);
      if (res.error) throw toAppError(res.error);
      const rows = (res.data ?? []) as EnquiryRow[];
      const total = res.count ?? rows.length;
      return { rows, total, hasMore: (q.page + 1) * ENQ_PAGE < total };
    },
    async get(id) {
      const row = await run(() => sb.from('admin_enquiry_list').select('*').eq('id', id).single());
      return row as EnquiryRow;
    },
    async photoUrls(paths) {
      if (!paths.length) return [];
      const res = await sb.storage.from('enquiry-photos').createSignedUrls(paths, 3600);
      if (res.error) throw toAppError(res.error);
      return paths.map((p) => res.data?.find((d) => d.path === p)?.signedUrl || null);
    },
    async update(id, v) {
      const rows = await run(() => sb.from('enquiries').update({ status: v.status, admin_note: v.admin_note }).eq('id', id).select('id, status'));
      if (!rows.length) throw new AppError('denied', `Not saved. ${MSG.denied}`, '42501');
    },
    async remove(id, photoPaths) {
      if (photoPaths.length) await sb.storage.from('enquiry-photos').remove(photoPaths).catch(() => {});
      const rows = await run(() => sb.from('enquiries').delete().eq('id', id).select('id'));
      if (!rows.length) throw new AppError('denied', `Not deleted. ${MSG.denied}`, '42501');
    },
    async newCount() {
      const res = await sb.from('enquiries').select('id', { count: 'exact', head: true }).eq('status', 'new');
      if (res.error) throw toAppError(res.error);
      return res.count ?? 0;
    },
    async exportRows(q) {
      const out: EnquiryRow[] = [];
      for (let from = 0; ; from += 1000) {
        const res = await filtered(q, from, from + 999);
        if (res.error) throw toAppError(res.error);
        const rows = (res.data ?? []) as EnquiryRow[];
        out.push(...rows);
        if (rows.length < 1000) break;
      }
      return out;
    },
  };
}
