import { Icon, type IconName } from '../ui';
import { PageHead, useTitle } from './common';

export function MoreScreen({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  useTitle('More');
  const items: { href: string; label: string; hint: string; icon: IconName; ext?: boolean }[] = [
    { href: '#/low', label: 'Running low', hint: 'Counted parts that need restocking', icon: 'low' },
    { href: '#/asked', label: 'Most asked', hint: 'What customers ask about most', icon: 'trend' },
    { href: '#/sources', label: 'Where enquiries come from', hint: 'Which pages and buttons bring WhatsApp and calls', icon: 'pin' },
    { href: '#/photos', label: 'Photo queue', hint: 'Take photos for products that have none', icon: 'camera' },
    { href: '#/replies', label: 'Saved replies', hint: 'Ready WhatsApp messages for leads', icon: 'reply' },
    { href: '#/categories', label: 'Categories', hint: 'Add, rename, hide and reorder', icon: 'grid' },
    { href: '#/history', label: 'History', hint: 'Everything that was changed', icon: 'clock' },
    { href: '#/deleted', label: 'Recently deleted', hint: 'Bring back a product within 30 days', icon: 'bin' },
    { href: '/', label: 'View website', hint: 'Opens the public site', icon: 'site', ext: true },
  ];
  return (
    <>
      <PageHead title="More" />
      <ul class="a-menu-list" role="list">
        {items.map((i) => (
          <li>
            <a href={i.href} target={i.ext ? '_blank' : undefined} rel={i.ext ? 'noopener' : undefined}>
              <Icon name={i.icon} size={22} />
              <span><strong>{i.label}</strong><small>{i.hint}</small></span>
              <Icon name="chevron" size={18} />
            </a>
          </li>
        ))}
        <li>
          <button type="button" onClick={onSignOut}>
            <Icon name="out" size={22} />
            <span><strong>Sign out</strong><small>{email || 'Signed in'}</small></span>
          </button>
        </li>
      </ul>
    </>
  );
}
