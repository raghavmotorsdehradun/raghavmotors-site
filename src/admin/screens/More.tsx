import { useEffect, useState } from 'preact/hooks';
import { useAdmin } from '../ctx';
import { AppError } from '../data/errors';
import type { SiteTheme } from '../store/types';
import { applyAdminTheme, rememberedTheme } from '../theme';
import { Icon, Segmented, type IconName } from '../ui';
import { PageHead, useTitle } from './common';

/** A public page's address. On admin.<domain> the path "/" is the admin itself, so send it to the main site. */
function siteHref(path: string): string {
  const h = location.hostname.toLowerCase();
  return h.startsWith('admin.') ? `${location.protocol}//${h.slice('admin.'.length)}${path}` : path;
}

const LOOKS: { value: SiteTheme; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
];

/** Website look: Dark or Light for the public site (and this admin). Saves on tap. */
function WebsiteLook() {
  const { store, toast } = useAdmin();
  const [look, setLook] = useState<SiteTheme>(rememberedTheme);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    store.settings.getTheme().then((t) => { if (live) { setLook(t); applyAdminTheme(t); } }, () => {});
    return () => { live = false; };
  }, []);

  const pick = async (t: SiteTheme) => {
    if (busy || t === look) return;
    const before = look;
    setLook(t);
    setBusy(true);
    try {
      await store.settings.setTheme(t);
      applyAdminTheme(t);
      toast(`Website look set to ${t === 'light' ? 'Light' : 'Dark'}. Customers see it within a minute.`);
    } catch (e) {
      setLook(before);
      toast(e instanceof AppError ? e.message : 'Not saved. Check your internet and try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section class="a-look" aria-labelledby="look-h">
      <h2 class="a-h2" id="look-h">Website look</h2>
      <div class="a-look-body">
        <p class="a-look-text">Colours of the website for every customer. This admin follows it too.</p>
        <div class={busy ? 'a-look-seg is-busy' : 'a-look-seg'} aria-busy={busy}>
          <Segmented label="Website look" value={look} options={LOOKS} onChange={pick} />
        </div>
        <p class="a-look-preview">
          <span>Preview first:</span>
          {LOOKS.map((o) => (
            <a class="a-link" href={siteHref(`/?theme=${o.value}`)} target="_blank" rel="noopener">
              {o.label}<Icon name="site" size={15} />
            </a>
          ))}
        </p>
      </div>
    </section>
  );
}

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
    { href: siteHref('/'), label: 'View website', hint: 'Opens the public site', icon: 'site', ext: true },
  ];
  return (
    <>
      <PageHead title="More" />
      <WebsiteLook />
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
