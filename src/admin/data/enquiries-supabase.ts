/** Real leads calls: admin_leads (people) and admin_enquiry_list (enquiries). Admins only: RLS refuses everyone else. */
import { AppError, MSG, toAppError } from './errors';
import { getClient, type Client } from '../store/client';
import { PAGE, searchParts, sinceOf, todayIst, type LeadFilters, type LeadRow, type LeadsApi, type MostAskedRow, type PersonRow, type SavedReply } from './enquiries-lib';

const pg = (v: string) => v.replace(/[,()*\\%_"]/g, '');

export function makeSupabaseLeads(): LeadsApi {
  const sb = (): Promise<Client> => getClient();

  const orSearch = (f: LeadFilters, cols: string[]) => {
    const { text, digits } = searchParts(f.search);
    return [...(text ? cols.map((c) => `${c}.ilike.*${text}*`) : []), ...(digits ? [`phone.like.*${digits}*`] : [])].join(',');
  };

  async function peopleQuery(f: LeadFilters, from: number, to: number, count: boolean) {
    const c = await sb();
    let q = c.from('admin_leads').select('*', count ? { count: 'exact' } : undefined).order('last_seen', { ascending: false }).range(from, to);
    if (!f.showSuspect) q = q.eq('suspect', false);
    if (f.status) q = q.eq('last_status', f.status);
    if (f.type) q = q.contains('types', [f.type]);
    const since = sinceOf(f.range);
    if (since) q = q.gte('last_seen', since);
    if (f.dueOnly) q = q.lte('next_follow_up', todayIst());
    const ors = orSearch(f, ['name', 'email', 'all_asked']);
    if (ors) q = q.or(ors);
    return q;
  }

  async function enquiryQuery(f: LeadFilters, from: number, to: number, count: boolean) {
    const c = await sb();
    let q = c.from('admin_enquiry_list').select('*', count ? { count: 'exact' } : undefined).order('created_at', { ascending: false }).range(from, to);
    if (!f.showSuspect) q = q.eq('suspect', false);
    if (f.status) q = q.eq('status', f.status);
    if (f.type) q = q.eq('type', f.type);
    const since = sinceOf(f.range);
    if (since) q = q.gte('created_at', since);
    if (f.dueOnly) q = q.neq('status', 'closed').lte('follow_up_at', todayIst());
    if (f.person) {
      const ors = [f.person.phone && `phone.eq.${pg(f.person.phone)}`, f.person.email && `email.eq.${pg(f.person.email)}`].filter(Boolean).join(',');
      if (ors) q = q.or(ors);
    }
    const ors = orSearch(f, ['name', 'email', 'product_name', 'message']);
    if (ors) q = q.or(ors);
    return q;
  }

  return {
    async people(f, page) {
      const r = await peopleQuery(f, page * PAGE, page * PAGE + PAGE - 1, true);
      if (r.error) throw toAppError(r.error);
      const rows = (r.data ?? []) as PersonRow[];
      const total = r.count ?? rows.length;
      return { rows, total, hasMore: (page + 1) * PAGE < total };
    },
    async enquiries(f, page) {
      const r = await enquiryQuery(f, page * PAGE, page * PAGE + PAGE - 1, true);
      if (r.error) throw toAppError(r.error);
      const rows = (r.data ?? []) as LeadRow[];
      const total = r.count ?? rows.length;
      return { rows, total, hasMore: (page + 1) * PAGE < total };
    },
    async get(id) {
      const c = await sb();
      const r = await c.from('admin_enquiry_list').select('*').eq('id', id).maybeSingle();
      if (r.error) throw toAppError(r.error);
      if (!r.data) throw new AppError('notfound', 'That lead no longer exists.', 'PGRST116');
      return r.data as LeadRow;
    },
    async photoUrls(paths) {
      if (!paths.length) return [];
      const c = await sb();
      const r = await c.storage.from('enquiry-photos').createSignedUrls(paths, 3600);
      if (r.error) throw toAppError(r.error);
      return paths.map((p) => r.data?.find((d) => d.path === p)?.signedUrl || null);
    },
    async update(id, v) {
      const c = await sb();
      const patch: Record<string, unknown> = { status: v.status, admin_note: v.admin_note };
      if (v.follow_up_at !== undefined) patch.follow_up_at = v.follow_up_at;
      const r = await c.from('enquiries').update(patch).eq('id', id).select('id');
      if (r.error) throw toAppError(r.error);
      if (!r.data?.length) throw new AppError('denied', `Not saved. ${MSG.denied}`, '42501');
    },
    async followUps() {
      const c = await sb();
      const r = await c.from('admin_enquiry_list').select('*').neq('status', 'closed').eq('suspect', false)
        .not('follow_up_at', 'is', null).lte('follow_up_at', todayIst()).order('follow_up_at', { ascending: true }).limit(50);
      if (r.error) throw toAppError(r.error);
      return (r.data ?? []) as LeadRow[];
    },
    replies: {
      async list() {
        const c = await sb();
        const r = await c.from('shop_replies').select('id, title, body, sort_order').order('sort_order', { ascending: true }).order('updated_at', { ascending: true });
        if (r.error) throw toAppError(r.error);
        return (r.data ?? []) as SavedReply[];
      },
      async save(v) {
        const c = await sb();
        const row = { title: v.title, body: v.body, sort_order: v.sort_order, updated_at: new Date().toISOString() };
        const q = v.id ? c.from('shop_replies').update(row).eq('id', v.id) : c.from('shop_replies').insert(row);
        const r = await q.select('id, title, body, sort_order');
        if (r.error) throw toAppError(r.error);
        const out = r.data?.[0];
        if (!out) throw new AppError('denied', `Not saved. ${MSG.denied}`, '42501');
        return out as SavedReply;
      },
      async remove(id) {
        const c = await sb();
        const r = await c.from('shop_replies').delete().eq('id', id).select('id');
        if (r.error) throw toAppError(r.error);
        if (!r.data?.length) throw new AppError('denied', `Not deleted. ${MSG.denied}`, '42501');
      },
    },
    async mostAsked(since) {
      const c = await sb();
      const r = await c.rpc('admin_most_asked', { since });
      if (r.error) throw toAppError(r.error);
      return (r.data ?? []) as MostAskedRow[];
    },
    async partRequests(since) {
      const c = await sb();
      const r = await c.from('admin_enquiry_list').select('*').eq('type', 'part_request').eq('suspect', false).gte('created_at', since)
        .order('created_at', { ascending: false }).limit(100);
      if (r.error) throw toAppError(r.error);
      return (r.data ?? []) as LeadRow[];
    },
    async remove(id, photoPaths) {
      const c = await sb();
      if (photoPaths.length) await c.storage.from('enquiry-photos').remove(photoPaths).catch(() => {});
      const r = await c.from('enquiries').delete().eq('id', id).select('id');
      if (r.error) throw toAppError(r.error);
      if (!r.data?.length) throw new AppError('denied', `Not deleted. ${MSG.denied}`, '42501');
    },
    async newCount() {
      const c = await sb();
      const r = await c.from('enquiries').select('id', { count: 'exact', head: true }).eq('status', 'new').eq('suspect', false);
      if (r.error) throw toAppError(r.error);
      return r.count ?? 0;
    },
    async suspectCount() {
      const c = await sb();
      const r = await c.from('admin_leads').select('person_key', { count: 'exact', head: true }).eq('suspect', true);
      if (r.error) throw toAppError(r.error);
      return r.count ?? 0;
    },
    async exportPeople(f) {
      const out: PersonRow[] = [];
      for (let from = 0; ; from += 1000) {
        const r = await peopleQuery(f, from, from + 999, false);
        if (r.error) throw toAppError(r.error);
        const rows = (r.data ?? []) as PersonRow[];
        out.push(...rows);
        if (rows.length < 1000) break;
      }
      return out;
    },
  };
}
