import { rememberedTheme } from '../theme';
import { Icon, type IconName } from '../ui';
import { PageHead, siteHref, useTitle } from './common';

interface Item { href: string; label: string; hint?: string; icon: IconName; ext?: boolean }

/** Everything that has no tab and no place on Home, grouped by what it is about. The least used go last. */
export function MoreScreen({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  useTitle('More');

  const groups: { id: string; title: string; items: Item[] }[] = [
    { id: 'website', title: 'Website', items: [
      { href: '#/look', label: 'Website look', hint: rememberedTheme() === 'light' ? 'Light' : 'Dark', icon: 'eye' },
      { href: siteHref('/'), label: 'View website', icon: 'site', ext: true },
    ] },
    { id: 'stock', title: 'Products', items: [
      { href: '#/categories', label: 'Categories', icon: 'grid' },
      { href: '#/photos', label: 'Photo queue', icon: 'camera' },
      { href: '#/deleted', label: 'Recently deleted', icon: 'bin' },
      { href: '#/low', label: 'Running low', icon: 'low' },
    ] },
    { id: 'customers', title: 'Customers', items: [
      { href: '#/asked', label: 'Most asked', icon: 'trend' },
      { href: '#/replies', label: 'Saved replies', icon: 'reply' },
    ] },
    { id: 'account', title: 'Records and account', items: [
      { href: '#/history', label: 'History', icon: 'clock' },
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
                  <span><strong>{i.label}</strong>{i.hint && <small>{i.hint}</small>}</span>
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
