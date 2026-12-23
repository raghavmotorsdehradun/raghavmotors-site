import { useEffect, useState } from 'preact/hooks';
import { reviewsFrom } from '../../lib/review-counts';
import { useAdmin } from '../ctx';
import { rememberedTheme } from '../theme';
import { Icon, type IconName } from '../ui';
import { PageHead, siteHref, useTitle } from './common';

interface Item { href: string; label: string; hint: string; icon: IconName; ext?: boolean }

/** Everything that has no tab of its own, grouped by what it is about. Most used first. */
export function MoreScreen({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  useTitle('More');
  const { store } = useAdmin();
  const [counts, setCounts] = useState('Google and Justdial numbers');
  useEffect(() => {
    let live = true;
    store.settings.getReviewCounts().then((c) => {
      const r = reviewsFrom(c ?? {});
      if (live) setCounts(`Google ${r.googleRating.count}, Justdial ${r.justdial.count}`);
    }, () => {});
    return () => { live = false; };
  }, [store]);

  const groups: { id: string; title: string; items: Item[] }[] = [
    { id: 'website', title: 'Website', items: [
      { href: '#/reviews', label: 'Review counts', hint: counts, icon: 'edit' },
      { href: '#/look', label: 'Website look', hint: rememberedTheme() === 'light' ? 'Light' : 'Dark', icon: 'eye' },
      { href: siteHref('/'), label: 'View website', hint: 'Opens the public site', icon: 'site', ext: true },
    ] },
    { id: 'stock', title: 'Products', items: [
      { href: '#/photos', label: 'Photo queue', hint: 'Take photos for products that have none', icon: 'camera' },
      { href: '#/low', label: 'Running low', hint: 'Counted parts that need restocking', icon: 'low' },
      { href: '#/categories', label: 'Categories', hint: 'Add, rename, hide and reorder', icon: 'grid' },
      { href: '#/deleted', label: 'Recently deleted', hint: 'Bring back a product within 30 days', icon: 'bin' },
    ] },
    { id: 'customers', title: 'Customers', items: [
      { href: '#/asked', label: 'Most asked', hint: 'What customers ask about most', icon: 'trend' },
      { href: '#/sources', label: 'Where enquiries come from', hint: 'Which pages and buttons bring WhatsApp and calls', icon: 'pin' },
      { href: '#/replies', label: 'Saved replies', hint: 'Ready WhatsApp messages for leads', icon: 'reply' },
    ] },
    { id: 'account', title: 'Records and account', items: [
      { href: '#/history', label: 'History', hint: 'Everything that was changed', icon: 'clock' },
    ] },
  ];
  return (
    <>
      <PageHead title="More" />
      {groups.map((g) => (
        <section class="a-menu-group" aria-labelledby={`more-${g.id}`}>
          <h2 class="a-h2" id={`more-${g.id}`}>{g.title}</h2>
          <ul class="a-menu-list" role="list">
            {g.items.map((i) => (
              <li>
                <a href={i.href} target={i.ext ? '_blank' : undefined} rel={i.ext ? 'noopener' : undefined}>
                  <Icon name={i.icon} size={22} />
                  <span><strong>{i.label}</strong><small>{i.hint}</small></span>
                  <Icon name="chevron" size={18} />
                </a>
              </li>
            ))}
            {g.id === 'account' && (
              <li>
                <button type="button" onClick={onSignOut}>
                  <Icon name="out" size={22} />
                  <span><strong>Sign out</strong><small>{email || 'Signed in'}</small></span>
                </button>
              </li>
            )}
          </ul>
        </section>
      ))}
    </>
  );
}
