/** The small "Follow up 5 Dec" tag used on lead rows. */
import { dayShort, daysLate } from '../data/enquiries-lib';
import './extra.css';

/** "Follow up 5 Dec" (overdue ones in the warning colour). Renders nothing without a day. */
export function FollowTag({ day, closed }: { day: string | null | undefined; closed?: boolean }) {
  if (!day || closed) return null;
  const late = daysLate(day);
  const text = late === 0 ? 'Follow up today' : late === -1 ? 'Follow up tomorrow' : `Follow up ${dayShort(day)}`;
  return <span class={'fu-tag' + (late > 0 ? ' is-late' : late === 0 ? ' is-today' : '')}>{text}</span>;
}
