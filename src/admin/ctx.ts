/** Shared context for the admin screens (packages B, C and D import this). */
import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { AdminCatalogue, AdminStore } from './store/types';

export interface AdminCtx {
  store: AdminStore;
  catalogue: AdminCatalogue; // latest loaded
  reload(): Promise<void>; // re-run store.load() and refresh every screen
  toast(message: string, tone?: 'ok' | 'error'): void;
  confirm(o: { title: string; body?: string; ok: string; danger?: boolean }): Promise<boolean>;
  go(hash: string): void; // e.g. go('#/products'), go('#/products/<id>')
}

export const AdminContext = createContext<AdminCtx>(null as unknown as AdminCtx);
export const useAdmin = (): AdminCtx => useContext(AdminContext);
