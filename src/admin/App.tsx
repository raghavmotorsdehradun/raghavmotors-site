import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { getAdminData, IS_DEMO } from './data';
import type { AdminData } from './data/types';
import { AppError } from './data/errors';
import { AppCtx, BrandBand, Icon, Notice, Spinner, useConfirm, useToasts, type Ctx } from './ui';
import { Login, NoAdmin } from './Login';
import { ProductList } from './screens/ProductList';
import { DeletedList } from './screens/DeletedList';
import { ProductForm } from './screens/ProductForm';
import { Lists } from './screens/Lists';
import { SettingsScreen } from './screens/Settings';
import { StatsScreen } from './screens/Stats';
import { EnquiryDetail, EnquiryList } from './screens/Enquiries';

type Phase = 'boot' | 'offline' | 'login' | 'noadmin' | 'app';

/** The WhatsApp link /admin/enquiries/?id=<uuid> opens that enquiry (data-contract 13.6). */
function startHash(): string {
  if (location.hash) return location.hash;
  if (/^\/admin\/enquiries\/?$/.test(location.pathname)) {
    const id = new URLSearchParams(location.search).get('id') || '';
    return /^[0-9a-f-]{36}$/i.test(id) ? `#/enquiries/${id.toLowerCase()}` : '#/enquiries';
  }
  return '#/products';
}

export function useHash(): [string, (h: string, replace?: boolean) => void] {
  const [hash, setHash] = useState(startHash);
  useEffect(() => {
    const on = () => { setHash(location.hash || '#/products'); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = useCallback((h: string, replace = false) => {
    if (replace) history.replaceState(null, '', h);
    else location.hash = h;
    setHash(h);
  }, []);
  return [hash, go];
}

const NAV = [
  { href: '#/products', label: 'Products', match: /^#\/products\/?$/ },
  { href: '#/enquiries', label: 'Enquiries', match: /^#\/enquiries/ },
  { href: '#/deleted', label: 'Deleted', match: /^#\/deleted/ },
  { href: '#/lists/categories', label: 'Lists', match: /^#\/lists/ },
  { href: '#/settings', label: 'Settings', match: /^#\/settings/ },
  { href: '#/stats', label: 'Stats', match: /^#\/stats/ },
];

export default function App() {
  const [data, setData] = useState<AdminData | null>(null);
  const [phase, setPhase] = useState<Phase>('boot');
  const [loginNote, setLoginNote] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [bytes, setBytes] = useState<number | null>(null);
  const [newEnq, setNewEnq] = useState(0);
  const [menu, setMenu] = useState(false);
  const quiet = useRef(false);
  const signOut = async (d: AdminData) => { quiet.current = true; await d.auth.signOut(); setTimeout(() => (quiet.current = false), 500); };
  const [hash, go] = useHash();
  const toasts = useToasts();
  const confirm = useConfirm();

  const boot = useCallback(async () => {
    setPhase('boot');
    try {
      const d = await getAdminData();
      setData(d);
      const s = await d.auth.session();
      if (!s) return setPhase('login');
      setEmail(s.email ?? '');
      if (await d.auth.isAdmin()) setPhase('app');
      else { await signOut(d); setPhase('noadmin'); }
    } catch (e) {
      if (e instanceof AppError && e.kind === 'expired') return setPhase('login');
      setPhase('offline');
    }
  }, []);
  useEffect(() => { boot(); }, [boot]);

  useEffect(() => {
    if (!data) return;
    return data.auth.onSignedOut(() => { if (quiet.current) return; setLoginNote('You were logged out. Log in again. Your unsaved changes are kept.'); setPhase('login'); });
  }, [data]);

  useEffect(() => {
    if (phase !== 'app' || !data) return;
    data.stats.storageBytes().then(setBytes).catch(() => {});
  }, [phase, data]);

  useEffect(() => {
    if (phase !== 'app' || !data) return;
    data.enquiries.newCount().then(setNewEnq).catch(() => {});
  }, [phase, data, hash]);

  const ctx = useMemo<Ctx | null>(() => data && {
    data,
    toast: toasts.show,
    confirm: confirm.ask,
    go,
    expired: () => { setLoginNote('Your login ran out. Log in again. Your unsaved changes are kept.'); setPhase('login'); },
    storage: bytes === null ? null : { bytes },
  }, [data, bytes]);

  async function afterLogin() {
    if (!data) return;
    setLoginNote(null);
    try {
      const s = await data.auth.session();
      setEmail(s?.email || '');
      if (!(await data.auth.isAdmin())) { await signOut(data); return setPhase('noadmin'); }
      setPhase('app');
    } catch (e) {
      setLoginNote((e as AppError).message);
      setPhase('login');
    }
  }

  const banner = IS_DEMO && <div class="a-demo" role="note">Demo data, nothing is saved</div>;

  if (phase === 'boot') return <>{banner}<Spinner /></>;
  if (phase === 'offline') {
    return (
      <>
        {banner}
        <BrandBand />
        <main class="a-login">
          <h1 class="a-login-title">Admin</h1>
          <Notice tone="error" action={{ label: 'Retry', run: boot }}>No internet. Tap Retry when you are back online.</Notice>
        </main>
      </>
    );
  }
  if (phase === 'login' && data) return <>{banner}<Login data={data} notice={loginNote} onDone={afterLogin} /></>;
  if (phase === 'noadmin' && data) return <>{banner}<NoAdmin data={data} onOut={() => setPhase('login')} /></>;
  if (!ctx || !data) return null;

  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const isForm = (parts[0] === 'products' || parts[0] === 'enquiries') && parts.length > 1;
  let screen;
  if (parts[0] === 'enquiries' && parts[1]) screen = <EnquiryDetail key={parts[1]} id={parts[1]} />;
  else if (parts[0] === 'enquiries') screen = <EnquiryList />;
  else if (isForm) screen = <ProductForm key={parts[1] ?? 'x'} id={parts[1] === 'new' ? null : (parts[1] ?? null)} />;
  else if (parts[0] === 'deleted') screen = <DeletedList />;
  else if (parts[0] === 'lists') screen = <Lists tab={(parts[1] as 'categories' | 'cars' | 'brands') || 'categories'} />;
  else if (parts[0] === 'settings') screen = <SettingsScreen />;
  else if (parts[0] === 'stats') screen = <StatsScreen />;
  else screen = <ProductList />;

  const title = parts[0] === 'enquiries' ? 'Enquiries' : parts[0] === 'deleted' ? 'Recently deleted' : parts[0] === 'lists' ? 'Lists' : parts[0] === 'settings' ? 'Shop settings' : parts[0] === 'stats' ? 'Stats' : 'Products';

  return (
    <AppCtx.Provider value={ctx}>
      {banner}
      {!isForm && (
        <header class="a-top">
          <div class="a-top-in">
            <div class="a-top-text">
              <span class="a-brand"><img src="/logo-mark.svg" alt="" width="22" height="22" />Raghav Motors <span class="a-brand-sub">Admin</span></span>
              <h1 class="a-top-title">{title}</h1>
            </div>
            <div class="a-top-links">
              <span class="a-top-who">{email}</span>
              <a href="/" target="_blank" rel="noopener">View website</a>
              <button type="button" onClick={async () => { await signOut(data); setLoginNote(null); setPhase('login'); }}>Sign out</button>
            </div>
            <button type="button" class="a-iconbtn a-menubtn" aria-label="Admin menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
              <Icon name={menu ? 'close' : 'menu'} />
            </button>
          </div>
          {menu && (
            <div class="a-menu" role="menu">
              <div class="a-menu-who">{email || 'Signed in'}</div>
              <a role="menuitem" href="/" target="_blank" rel="noopener">View website <Icon name="site" size={18} /></a>
              <button type="button" role="menuitem" onClick={async () => { setMenu(false); await signOut(data); setLoginNote(null); setPhase('login'); }}>
                Sign out <Icon name="out" size={18} />
              </button>
            </div>
          )}
        </header>
      )}
      {!isForm && (
        <nav class="a-nav" aria-label="Admin sections">
          {NAV.map((n) => (
            <a href={n.href} aria-current={n.match.test(hash) || (n.href === '#/products' && hash === '#/') ? 'page' : undefined}>
              {n.label}{n.href === '#/enquiries' && newEnq > 0 && <span class="a-nav-n" aria-label={`, ${newEnq} new`}>{newEnq > 99 ? '99+' : newEnq}</span>}
            </a>
          ))}
        </nav>
      )}
      <main class={'a-main' + (isForm ? ' is-form' : '')} id="main">{screen}</main>
      {toasts.node}
      {confirm.node}
    </AppCtx.Provider>
  );
}
