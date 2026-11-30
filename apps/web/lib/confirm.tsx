'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

type Opts = { title: string; body?: string; label?: string; keep?: string; danger?: boolean };
type Ask = (o: Opts) => Promise<boolean>;
const Ctx = createContext<Ask>(async o => (typeof window !== 'undefined' ? window.confirm(o.body ? `${o.title}\n\n${o.body}` : o.title) : false));
export const useConfirm = () => useContext(Ctx);

// A styled question that replaces the browser's plain pop-up. `await confirm({ title, body, label })` gives true or false.
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [o, setO] = useState<Opts | null>(null);
  const done = useRef<((v: boolean) => void) | null>(null);
  const ask = useCallback<Ask>(opts => new Promise(res => { done.current?.(false); done.current = res; setO(opts); }), []);
  const close = (v: boolean) => { const r = done.current; done.current = null; setO(null); r?.(v); };
  useEffect(() => {
    if (!o) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [o]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Ctx.Provider value={ask}>
      {children}
      {o && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 sm:items-center print:hidden" role="alertdialog" aria-modal="true" aria-label={o.title} onClick={e => { if (e.target === e.currentTarget) close(false); }}>
          <div className="w-full rounded-t-3xl bg-card p-5 pb-[calc(20px+env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-3xl">
            <h2 className="text-lg font-extrabold">{o.title}</h2>
            {o.body && <p className="mt-2 text-[15px] text-muted">{o.body}</p>}
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button type="button" autoFocus onClick={() => close(false)} className="h-12 rounded-2xl border-[1.5px] border-edge bg-card text-[15px] font-bold">{o.keep ?? 'Keep it'}</button>
              <button type="button" onClick={() => close(true)} className={`h-12 rounded-2xl text-[15px] font-bold text-white ${o.danger === false ? 'bg-brand' : 'bg-danger'}`}>{o.label ?? 'Delete'}</button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}
