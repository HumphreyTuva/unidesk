'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Upload } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

type Item = { id: string; unitCode: string; year: number; sitting: string | null; status: 'PENDING' | 'APPROVED' | 'REJECTED'; reason: string | null; rewarded: boolean };
type Mine = { items: Item[]; approved: number; bonus: number; perPaper: number; cap: number };

// "Share a paper": the way to earn free downloads by adding papers we are missing. `compact` is just the invitation; the full card also lists what the student has sent.
export default function ShareCard({ compact, reward }: { compact?: boolean; reward?: boolean }) {
  const { user } = useAuth();
  const [m, setM] = useState<Mine | null>(null);
  useEffect(() => { if (user) api<Mine>('/uploads/mine').then(setM).catch(() => setM(null)); }, [user]);
  if (!user || !m) return null;
  const full = m.bonus >= m.cap;

  return (
    <section className="rounded-2xl border-[1.5px] border-line bg-card p-4" aria-label="Share a paper">
      <h2 className="text-[16px] font-extrabold">Share a paper</h2>
      <p className="mt-1 text-[14px] leading-relaxed text-muted">
        {reward && !full ? `Have a past paper we don’t? Share it. When we add it, you get ${m.perPaper} more free downloads, up to ${m.cap}.` : 'Have a past paper we don’t? Share it so other students can use it. Thank you for helping.'}
      </p>
      <Link href="/papers/share" className="mt-3 flex h-12 items-center justify-center gap-2 rounded-2xl border-[1.5px] border-brand bg-card text-[14px] font-bold text-brand-ink"><Upload size={17} aria-hidden /> Share a paper</Link>
      {!compact && m.items.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {m.items.slice(0, 6).map(i => (
            <li key={i.id} className="flex items-start justify-between gap-3 text-[13px]">
              <span className="min-w-0"><b>{i.unitCode}</b> <span className="text-muted">{i.year}{i.sitting ? ` · ${i.sitting}` : ''}</span>{i.status === 'REJECTED' && i.reason && <span className="block text-muted">{i.reason}</span>}</span>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-bold ${i.status === 'APPROVED' ? 'bg-ok-soft text-ok' : i.status === 'REJECTED' ? 'bg-danger-soft text-danger' : 'bg-amber-soft text-amber-ink'}`}>
                {i.status === 'APPROVED' ? (i.rewarded ? `Added · +${m.perPaper}` : 'Added') : i.status === 'REJECTED' ? 'Not added' : 'Waiting'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
