/**
 * Follow-ups: the "Follow up today" card for Home, the small "Follow up 5 Dec" tag used on lead rows,
 * and the count. Data: src/admin/data/enquiries-api.ts.
 */
import { useEffect, useState } from 'preact/hooks';
import { leadsApi } from '../data/enquiries-api';
import { askedOf, dayShort, daysLate, lateText, showPhone, waLink, type LeadRow } from '../data/enquiries-lib';
import './leads.css';
import './extra.css';

const GLYPH = {
  whatsapp: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
} as const;
const Glyph = ({ name }: { name: keyof typeof GLYPH }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: GLYPH[name] }} />
);

/** "Follow up 5 Dec" (overdue ones in the warning colour). Renders nothing without a day. */
export function FollowTag({ day, closed }: { day: string | null | undefined; closed?: boolean }) {
  if (!day || closed) return null;
  const late = daysLate(day);
  const text = late === 0 ? 'Follow up today' : late === -1 ? 'Follow up tomorrow' : `Follow up ${dayShort(day)}`;
  return <span class={'fu-tag' + (late > 0 ? ' is-late' : late === 0 ? ' is-today' : '')}>{text}</span>;
}

export async function followUpsCount(): Promise<number> {
  return (await leadsApi().followUps()).length;
}

/** Home section "Follow up today": due and overdue leads. Renders nothing when there are none (or it cannot load). */
export function FollowUpsCard() {
  const [rows, setRows] = useState<LeadRow[] | null>(null);
  useEffect(() => {
    let live = true;
    leadsApi().followUps().then((r) => live && setRows(r), () => live && setRows([]));
    return () => { live = false; };
  }, []);
  if (!rows || rows.length === 0) return null;
  return (
    <section class="a-section fu-card" aria-labelledby="fu-h">
      <h2 class="a-h2" id="fu-h">Follow up today</h2>
      <ul class="fu-list" role="list">
        {rows.map((r) => {
          const title = r.name || (r.phone ? showPhone(r.phone) : r.email) || 'No name';
          const late = lateText(r.follow_up_at!);
          return (
            <li class="fu-row">
              <a class="fu-main" href={`#/leads/${r.id}`}>
                <span class="fu-l1"><span class="fu-nm">{title}</span>{late ? <span class="fu-tag is-late">{late}</span> : <span class="fu-tag is-today">Today</span>}</span>
                <span class="fu-l2">{askedOf(r) || 'Enquiry'}</span>
              </a>
              <span class="ld-q">
                {r.phone && <a class="ld-ib ld-wa" href={waLink(r.phone)} target="_blank" rel="noopener" aria-label={`WhatsApp ${r.name || 'this lead'}`}><Glyph name="whatsapp" /></a>}
                {r.phone && <a class="ld-ib" href={`tel:+91${r.phone}`} aria-label={`Call ${r.name || 'this lead'}`}><Glyph name="phone" /></a>}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
