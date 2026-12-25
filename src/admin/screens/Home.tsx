import { useEffect, useState } from 'preact/hooks';
import { reviewsFrom } from '../../lib/review-counts';
import { useAdmin } from '../ctx';
import { leadsApi } from '../data/enquiries-api';
import { Icon, plural, type IconName } from '../ui';
import { greeting } from '../lib';
import { shownCount } from './Featured';
import { PageHead, useTitle } from './common';

/** Three ways in, each with one line of real status. A number that cannot load is left out, never shown as 0. */
export function Home() {
  useTitle('Home');
  const { catalogue: cat, store } = useAdmin();
  const [fresh, setFresh] = useState<number | null>(null);
  const [due, setDue] = useState<number | null>(null);
  const [reviews, setReviews] = useState('');

  useEffect(() => {
    let live = true;
    const api = leadsApi();
    api.newCount().then((n) => live && setFresh(n), () => {});
    api.followUps().then((r) => live && setDue(r.length), () => {});
    store.settings.getReviewCounts().then((c) => {
      const r = reviewsFrom(c ?? {});
      if (live) setReviews(`Google ${r.googleRating.count}, Justdial ${r.justdial.count}`);
    }, () => {});
    return () => { live = false; };
  }, [store]);

  const leads = [
    fresh === null ? '' : fresh > 0 ? `${fresh} new` : 'No new leads',
    due ? `${plural(due, 'follow-up')} due` : '',
  ].filter(Boolean).join(', ');

  const items: { href: string; label: string; icon: IconName; status: string; hot?: boolean }[] = [
    { href: '#/leads', label: 'Leads', icon: 'chat', status: leads, hot: !!fresh || !!due },
    { href: '#/bestsellers', label: 'Bestsellers', icon: 'star', status: `${shownCount(cat)} on the home page` },
    { href: '#/reviews', label: 'Review counts', icon: 'edit', status: reviews },
  ];

  return (
    <>
      <PageHead title={greeting()} />
      <ul class="a-menu-list a-home" role="list">
        {items.map((i) => (
          <li>
            <a href={i.href}>
              <Icon name={i.icon} size={26} />
              <span><strong>{i.label}</strong><small class={i.hot ? 'is-hot' : ''}>{i.status}</small></span>
              <Icon name="chevron" size={18} />
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
