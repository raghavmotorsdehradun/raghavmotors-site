import type { ComponentType } from 'preact';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { AppError } from './data/errors';
import { AdminContext, type AdminCtx } from './ctx';
import { guardHashChange } from './leave-guard';
import { getStore, IS_DEMO } from './store';
import type { AdminCatalogue, AdminStore } from './store/types';
import { BrandBand, Icon, Notice, Spinner, useConfirm, useToasts, type IconName } from './ui';
import { Login, NoAdmin } from './Login';
import { Home } from './screens/Home';
import { ProductsScreen } from './screens/Products';
import { CategoriesScreen } from './screens/Categories';
import { FeaturedScreen } from './screens/Featured';
import { HistoryScreen } from './screens/History';
import { DeletedScreen } from './screens/Deleted';
import { MoreScreen } from './screens/More';
import { LookScreen, ReviewsScreen } from './screens/Website';
import { applyAdminTheme } from './theme';

type Phase = 'boot' | 'offline' | 'login' | 'noadmin' | 'app';

/** Screens other packages build. import.meta.glob keeps the build working while a file does not exist yet. */
type Mod = Record<string, unknown>;
const editorMods = import.meta.glob('./screens/product/ProductEditor.tsx') as Record<string, () => Promise<Mod>>;
const leadsMods = import.meta.glob('./screens/Leads.tsx') as Record<string, () => Promise<Mod>>;
/** Shop tools (2026-12-03): each screen loads only when opened. */
const toolMods: Record<string, { mods: Record<string, () => Promise<Mod>>; name: string }> = {
  low: { mods: import.meta.glob('./screens/LowStock.tsx') as Record<string, () => Promise<Mod>>, name: 'LowStockScreen' },
  asked: { mods: import.meta.glob('./screens/Asked.tsx') as Record<string, () => Promise<Mod>>, name: 'AskedScreen' },
  photos: { mods: import.meta.glob('./screens/PhotoQueue.tsx') as Record<string, () => Promise<Mod>>, name: 'PhotoQueueScreen' },
  replies: { mods: import.meta.glob('./screens/Replies.tsx') as Record<string, () => Promise<Mod>>, name: 'RepliesScreen' },
  analytics: { mods: import.meta.glob('./screens/Sources.tsx') as Record<string, () => Promise<Mod>>, name: 'SourcesScreen' },
};

function useLazy(mods: Record<string, () => Promise<Mod>>, want = true): Mod | null | 'missing' {
  const [m, setM] = useState<Mod | null | 'missing'>(null);
  useEffect(() => {
    if (!want) return;
    const load = Object.values(mods)[0];
    if (!load) return setM('missing');
    load().then(setM, () => setM('missing'));
  }, [want]);
  return m;
}
const pick = <T,>(m: Mod, name: string): T | undefined => (m[name] ?? undefined) as T | undefined;

/** The WhatsApp link /admin/enquiries/?id=<uuid> opens that lead; the old hash routes still work. */
function startHash(): string {
  if (/^\/admin\/enquiries\/?$/.test(location.pathname)) {
    const id = new URLSearchParams(location.search).get('id') || '';
    const h = /^[0-9a-f-]{36}$/i.test(id) ? `#/leads/${id.toLowerCase()}` : '#/leads';
    history.replaceState(null, '', '/admin/' + h);
    return h;
  }
  return fixHash(location.hash);
}
function fixHash(h: string): string {
  if (!h || h === '#') return '#/';
  return h.replace(/^#\/enquiries/, '#/leads').replace(/^#\/sources/, '#/analytics');
}

function useHash(ask: () => Promise<boolean>): [string, (h: string) => void] {
  const [hash, setHash] = useState(startHash);
  useEffect(() => {
    const on = (e: HashChangeEvent) => {
      if (guardHashChange(e, ask)) return;
      setHash(fixHash(location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = useCallback((h: string) => { location.hash = h; }, []);
  return [hash, go];
}

interface NavItem { href: string; label: string; icon: IconName; routes: string[] }
/** Screens reached from More: the More tab stays lit and the phone's top bar gets a way back. */
const MORE_SCREENS = ['look', 'categories', 'history', 'deleted', 'low', 'asked', 'photos', 'replies'];
/** Screens reached from Home on a phone: the top bar goes back there. */
const HOME_SCREENS = ['bestsellers', 'featured', 'reviews'];
const HOME: NavItem = { href: '#/', label: 'Home', icon: 'home', routes: [''] };
const PRODUCTS: NavItem = { href: '#/products', label: 'Products', icon: 'box', routes: ['products'] };
const LEADS: NavItem = { href: '#/leads', label: 'Leads', icon: 'chat', routes: ['leads'] };
const ANALYTICS: NavItem = { href: '#/analytics', label: 'Analytics', icon: 'trend', routes: ['analytics'] };
const MORE: NavItem = { href: '#/more', label: 'More', icon: 'more', routes: ['more', ...MORE_SCREENS] };
const TABS: NavItem[] = [{ ...HOME, routes: ['', ...HOME_SCREENS] }, PRODUCTS, LEADS, ANALYTICS, MORE];
/** The laptop rail has room for Bestsellers, so it lights there instead of Home. */
const RAIL: NavItem[] = [
  { ...HOME, routes: ['', 'reviews'] }, PRODUCTS, LEADS,
  { href: '#/bestsellers', label: 'Bestsellers', icon: 'star', routes: ['bestsellers', 'featured'] },
  ANALYTICS, MORE,
];
/** "page" on the screen itself, "true" on the section a screen sits under. */
const current = (n: NavItem, route: string) => (n.href === `#/${route}` ? 'page' : n.routes.includes(route) ? 'true' : undefined);

export default function App() {
  const [store, setStore] = useState<AdminStore | null>(null);
  const [phase, setPhase] = useState<Phase>('boot');
  const [loginNote, setLoginNote] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [catalogue, setCatalogue] = useState<AdminCatalogue | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [newLeads, setNewLeads] = useState(0);
  const quiet = useRef(false);
  const toasts = useToasts();
  const confirm = useConfirm();
  const [hash] = useHash(() => confirm.ask({ title: 'Leave without saving?', body: 'Your changes on this page will be lost.', ok: 'Leave', danger: true }));
  const leads = useLazy(leadsMods, phase === 'app');

  const signOut = async (s: AdminStore) => { quiet.current = true; await s.auth.signOut(); setCatalogue(null); setTimeout(() => (quiet.current = false), 500); };

  const loadAll = useCallback(async (s: AdminStore) => {
    setLoadErr(null);
    try { setCatalogue(await s.load()); }
    catch (e) {
      if (e instanceof AppError && e.kind === 'expired') { setLoginNote(e.message); setPhase('login'); return; }
      setLoadErr(e instanceof AppError ? e.message : 'The product list could not be loaded. Check your internet and try again.');
    }
  }, []);

  const boot = useCallback(async () => {
    setPhase('boot');
    try {
      const s = await getStore();
      setStore(s);
      // the admin follows the website look (a public read, no login needed); on an error keep the remembered one
      s.settings.getTheme().then(applyAdminTheme, () => {});
      const sess = await s.auth.session();
      if (!sess) return setPhase('login');
      setEmail(sess.email ?? '');
      if (await s.auth.isAdmin()) { setPhase('app'); loadAll(s); }
      else { await signOut(s); setPhase('noadmin'); }
    } catch (e) {
      if (e instanceof AppError && e.kind === 'expired') return setPhase('login');
      setPhase('offline');
    }
  }, []);
  useEffect(() => { boot(); }, [boot]);

  useEffect(() => {
    if (!store) return;
    return store.auth.onSignedOut(() => { if (quiet.current) return; setLoginNote('You were logged out. Log in again. Your unsaved changes are kept.'); setPhase('login'); });
  }, [store]);

  // New leads count for the badge (package D's file, when it exists).
  useEffect(() => {
    if (phase !== 'app' || !leads || leads === 'missing') return;
    const fn = pick<() => Promise<number>>(leads, 'newLeadsCount');
    fn?.().then(setNewLeads).catch(() => {});
  }, [phase, leads, hash]);

  const ctx = useMemo<AdminCtx | null>(() => store && catalogue && {
    store,
    catalogue,
    reload: async () => { setCatalogue(await store.load()); },
    toast: (message, tone) => toasts.show({ text: message, tone }),
    confirm: confirm.ask,
    go: (h) => { location.hash = h; },
  }, [store, catalogue]);

  async function afterLogin() {
    if (!store) return;
    setLoginNote(null);
    try {
      const s = await store.auth.session();
      setEmail(s?.email || '');
      if (!(await store.auth.isAdmin())) { await signOut(store); return setPhase('noadmin'); }
      setPhase('app');
      loadAll(store);
    } catch (e) {
      setLoginNote((e as AppError).message);
      setPhase('login');
    }
  }
  const doSignOut = async () => { if (!store) return; await signOut(store); setLoginNote(null); setPhase('login'); };

  const banner = IS_DEMO && <div class="a-demo" role="note">Demo data, nothing is saved</div>;

  if (phase === 'boot') return <>{banner}<Spinner /></>;
  if (phase === 'offline') {
    return (
      <>
        {banner}
        <BrandBand />
        <main class="a-login" id="main">
          <h1 class="a-login-title">Admin</h1>
          <Notice tone="error" action={{ label: 'Retry', run: boot }}>No internet. Tap Retry when you are back online.</Notice>
        </main>
      </>
    );
  }
  if (phase === 'login' && store) return <>{banner}<Login store={store} notice={loginNote} onDone={afterLogin} /></>;
  if (phase === 'noadmin') return <>{banner}<NoAdmin onOut={() => setPhase('login')} /></>;

  if (!ctx || !store) {
    return (
      <>
        {banner}
        <main class="a-main" id="main">
          {loadErr
            ? <div class="a-pad"><Notice tone="error" action={{ label: 'Retry', run: () => store && loadAll(store) }}>{loadErr}</Notice></div>
            : <Spinner label="Loading the product list" />}
        </main>
      </>
    );
  }

  const pathRaw = hash.replace(/^#\/?/, '').split('?')[0] ?? '';
  const parts = pathRaw.split('/').filter(Boolean);
  const route = parts[0] ?? '';
  const isForm = (route === 'products' && parts.length > 1) || (route === 'leads' && parts.length > 1);

  let screen;
  if (route === 'products' && parts[1]) screen = <EditorHost key={parts[1]} id={parts[1] === 'new' ? null : parts[1]} />;
  else if (route === 'products') screen = <ProductsScreen />;
  else if (route === 'categories') screen = <CategoriesScreen />;
  else if (route === 'bestsellers' || route === 'featured') screen = <FeaturedScreen />;
  else if (route === 'leads') screen = <LeadsHost mod={leads} id={parts[1] ?? null} />;
  else if (toolMods[route]) screen = <ToolHost key={route} route={route} />;
  else if (route === 'history') screen = <HistoryScreen />;
  else if (route === 'deleted') screen = <DeletedScreen />;
  else if (route === 'reviews') screen = <ReviewsScreen />;
  else if (route === 'look') screen = <LookScreen />;
  else if (route === 'more') screen = <MoreScreen email={email} onSignOut={doSignOut} />;
  else screen = <Home />;

  const badge = (it: NavItem) => (it.href === '#/leads' && newLeads > 0 ? <span class="a-tab-n" aria-label={`, ${newLeads} new`}>{newLeads > 99 ? '99+' : newLeads}</span> : null);

  return (
    <AdminContext.Provider value={ctx}>
      {banner}
      <div class={'a-shell' + (isForm ? ' is-form' : '')}>
        <aside class="a-rail" aria-label="Admin sections">
          <a class="a-rail-brand" href="#/"><img src="/logo-mark.svg" alt="" width="28" height="28" /><span>Raghav Motors<small>Admin</small></span></a>
          <nav class="a-rail-nav">
            {RAIL.map((n) => (
              <a href={n.href} aria-current={current(n, route)}><Icon name={n.icon} size={20} />{n.label}{badge(n)}</a>
            ))}
          </nav>
          <div class="a-rail-foot">
            <span class="a-rail-who">{email}</span>
            <a href="/" target="_blank" rel="noopener"><Icon name="site" size={18} />View website</a>
            <button type="button" onClick={doSignOut}><Icon name="out" size={18} />Sign out</button>
          </div>
        </aside>
        <div class="a-body">
          {!isForm && (
            <header class="a-top">
              {MORE_SCREENS.includes(route)
                ? <a class="a-topback" href="#/more"><Icon name="back" size={20} />More</a>
                : HOME_SCREENS.includes(route)
                ? <a class="a-topback" href="#/"><Icon name="back" size={20} />Home</a>
                : <a class="a-brand" href="#/"><img src="/logo-mark.svg" alt="" width="24" height="24" />Raghav Motors <span class="a-brand-sub">Admin</span></a>}
            </header>
          )}
          <main class={'a-main' + (isForm ? ' is-form' : '')} id="main">{screen}</main>
        </div>
        {!isForm && (
          <nav class="a-tabs" aria-label="Admin sections">
            {TABS.map((n) => (
              <a href={n.href} aria-current={current(n, route)}><span class="a-tab-ic"><Icon name={n.icon} size={22} />{badge(n)}</span><span>{n.label}</span></a>
            ))}
          </nav>
        )}
      </div>
      {toasts.node}
      {confirm.node}
    </AdminContext.Provider>
  );
}

function LeadsHost({ mod, id }: { mod: Mod | null | 'missing'; id: string | null }) {
  if (mod === null) return <Spinner />;
  const List = mod === 'missing' ? undefined : pick<ComponentType<Record<string, never>>>(mod, 'LeadsScreen');
  const Detail = mod === 'missing' ? undefined : pick<ComponentType<{ id: string }>>(mod, 'LeadDetail');
  if (id && Detail) return <Detail key={id} id={id} />;
  if (!id && List) return <List />;
  return <div class="a-pad"><Notice>Leads are not part of this build yet.</Notice></div>;
}

function ToolHost({ route }: { route: string }) {
  const t = toolMods[route]!;
  const m = useLazy(t.mods);
  if (m === null) return <Spinner />;
  const Screen = m === 'missing' ? undefined : pick<ComponentType<Record<string, never>>>(m, t.name);
  if (!Screen) return <div class="a-pad"><Notice>This screen is not part of this build yet.</Notice></div>;
  return <Screen />;
}

function EditorHost({ id }: { id: string | null }) {
  const m = useLazy(editorMods);
  if (m === null) return <Spinner />;
  const Editor = m === 'missing' ? undefined : (pick<ComponentType<{ id: string | null }>>(m, 'ProductEditor') ?? pick<ComponentType<{ id: string | null }>>(m, 'default'));
  if (!Editor) return <div class="a-pad"><Notice>The product editor is not part of this build yet.</Notice></div>;
  return <Editor id={id} />;
}
