'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, Check, ExternalLink, Loader2 } from 'lucide-react';
import SchoolDatalist, { SCHOOL_LIST_ID } from '@/components/SchoolDatalist';
import { api } from '@/lib/api';
import { useRequireAdmin } from '@/lib/useRequireAdmin';
import { useToast } from '@/lib/toast';
import { useConfirm } from '@/lib/confirm';
import { makePages, makePreview } from '@/lib/pdfPreview';

type Row = {
  id: string; status: 'PENDING' | 'APPROVED' | 'REJECTED'; unitCode: string; title: string | null; year: number; sitting: string | null; school: string | null;
  detected: string | null; mismatch: boolean; size: number; reason: string | null; paperId: string | null; createdAt: string; decidedAt: string | null;
  who: string; contact: string; duplicate: boolean;
};
const field = 'h-11 w-full rounded-xl border-[1.5px] border-edge bg-field px-3 text-[15px] text-ink placeholder:text-faint';
const REASONS = ['Wrong unit code or year', 'This is not a past paper', 'Too blurry to read', 'It shows personal details', 'We already have this paper', 'Other'];
const when = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Nairobi' });
const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;

function Item({ u, onDone }: { u: Row; onDone: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [img, setImg] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<'' | 'approve' | 'reject'>('');
  const [err, setErr] = useState('');
  const [f, setF] = useState({ unitCode: u.unitCode, title: u.title ?? '', year: String(u.year), sitting: u.sitting ?? '', school: u.school ?? '', aliases: '' });
  const [reason, setReason] = useState(REASONS[0]);
  const [other, setOther] = useState('');
  useEffect(() => () => { if (img) URL.revokeObjectURL(img); }, [img]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  // Fetch the student's PDF (only admins can) and show page 1 next to what the student typed.
  const review = async () => {
    setOpen(true); setErr('');
    if (file) return;
    setLoading(true);
    try {
      const r = await fetch(`/api/v1/admin/uploads/${u.id}/file`, { credentials: 'include' });
      if (!r.ok) throw new Error('Could not open the file. It may already have been dealt with.');
      const fl = new File([await r.blob()], `${u.unitCode}-${u.year}.pdf`, { type: 'application/pdf' });
      setFile(fl);
      const pv = await makePreview(fl, 900);
      if (pv) setImg(URL.createObjectURL(pv));
    } catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  };

  const approve = async () => {
    if (!file || busy) return;
    setBusy('approve'); setErr('');
    try {
      const form = new FormData();
      const pv = await makePreview(file);
      if (pv) form.append('preview', pv, 'preview.jpg');
      const pages = await makePages(file);
      pages.forEach((b, i) => form.append('pages', b, `${i + 1}.jpg`));
      form.append('unitCode', f.unitCode);
      form.append('title', f.title.trim() || f.unitCode);
      form.append('year', f.year);
      if (f.sitting.trim()) form.append('sitting', f.sitting.trim());
      if (f.school.trim()) form.append('school', f.school.trim());
      if (f.aliases.trim()) form.append('aliases', f.aliases.trim());
      const r = await api<{ rewarded: boolean }>(`/admin/uploads/${u.id}/approve`, 'POST', form);
      toast.ok(`${f.unitCode.toUpperCase()} is now in the library${r.rewarded ? ' and the student got their free downloads' : ''}`);
      onDone();
    } catch (e: any) { setErr(e.message); } finally { setBusy(''); }
  };

  const reject = async () => {
    const why = reason === 'Other' ? other.trim() : reason;
    if (!why) { setErr('Write a short reason for the student.'); return; }
    if (!(await confirm({ title: 'Not accept this paper?', body: `The student is told: “${why}”. Their file is deleted.`, label: 'Not accept', keep: 'Cancel' }))) return;
    setBusy('reject'); setErr('');
    try { await api(`/admin/uploads/${u.id}/reject`, 'POST', { reason: why }); toast.ok('The student has been told'); onDone(); }
    catch (e: any) { setErr(e.message); } finally { setBusy(''); }
  };

  return (
    <li className="rounded-[18px] border-[1.5px] border-line bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[16px] font-extrabold">{u.unitCode} <span className="font-medium text-muted">· {u.year}{u.sitting ? ` · ${u.sitting}` : ''}</span></p>
          <p className="mt-0.5 text-[13px] text-muted">{u.who}{u.contact && u.contact !== u.who ? ` (${u.contact})` : ''}{u.school ? ` · ${u.school}` : ''} · {mb(u.size)} · {when(u.createdAt)}</p>
        </div>
      </div>
      {u.status === 'PENDING' && (u.mismatch || u.duplicate) && (
        <div className="mt-2 flex flex-wrap gap-2">
          {u.mismatch && <span className="inline-flex items-center gap-1 rounded-full bg-amber-soft px-2.5 py-1 text-[12px] font-bold text-amber-ink"><AlertTriangle size={13} aria-hidden /> Page 1 mentions {u.detected}</span>}
          {u.duplicate && <span className="inline-flex items-center gap-1 rounded-full bg-amber-soft px-2.5 py-1 text-[12px] font-bold text-amber-ink"><AlertTriangle size={13} aria-hidden /> We may already have this</span>}
        </div>
      )}
      {u.status === 'REJECTED' && <p className="mt-2 text-[13px] text-muted">Not added: {u.reason}</p>}
      {u.status === 'APPROVED' && u.paperId && <Link href={`/papers/${u.paperId}`} className="mt-2 inline-flex items-center gap-1 text-[13px] font-bold text-brand-ink">View the paper <ExternalLink size={13} aria-hidden /></Link>}

      {u.status === 'PENDING' && !open && <button type="button" onClick={review} className="mt-3 h-11 w-full rounded-xl bg-brand font-bold text-white">Review</button>}

      {u.status === 'PENDING' && open && (
        <div className="mt-3 border-t border-line pt-3">
          {loading && <div className="flex justify-center py-8 text-brand-ink"><Loader2 className="animate-spin" aria-label="Loading the paper" /></div>}
          {!loading && img && <img src={img} alt={`First page of ${u.unitCode}`} className="max-h-[420px] w-full rounded-xl border border-line object-contain bg-white" />}
          {!loading && file && !img && <p className="rounded-xl bg-amber-soft px-3.5 py-2.5 text-[13px] text-amber-ink">Page 1 could not be shown here. Use “Open the PDF” to read it.</p>}
          <a href={`/api/v1/admin/uploads/${u.id}/file`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-[13px] font-bold text-brand-ink">Open the PDF <ExternalLink size={13} aria-hidden /></a>

          <p className="mt-3 text-[12px] text-muted">Check these against page 1, and fix anything that is wrong. Students will see exactly this.</p>
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            <input aria-label="Unit code" value={f.unitCode} onChange={set('unitCode')} className={field} placeholder="Unit code" autoCapitalize="characters" />
            <input aria-label="Year" type="number" inputMode="numeric" value={f.year} onChange={set('year')} className={field} placeholder="Year" />
          </div>
          <input aria-label="Title" value={f.title} onChange={set('title')} className={`${field} mt-2.5`} placeholder="Name of the unit" />
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <input aria-label="Sitting" value={f.sitting} onChange={set('sitting')} className={field} placeholder="Sitting" />
            <input aria-label="School" list={SCHOOL_LIST_ID} value={f.school} onChange={set('school')} className={field} placeholder="School" />
          </div>
          <SchoolDatalist />
          <input aria-label="Other codes for the same unit" value={f.aliases} onChange={set('aliases')} className={`${field} mt-2.5`} placeholder="Same unit under other codes (optional), e.g. SMA310" />

          {err && <p role="alert" className="mt-3 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger">{err}</p>}

          <button type="button" onClick={approve} disabled={!file || !!busy} className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand font-bold text-white disabled:opacity-50">
            {busy === 'approve' ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <Check size={18} aria-hidden />} Approve and add to the library
          </button>

          <div className="mt-4 rounded-xl border-[1.5px] border-line p-3">
            <label htmlFor={`why-${u.id}`} className="text-[13px] font-bold">Or do not accept it</label>
            <select id={`why-${u.id}`} value={reason} onChange={e => setReason(e.target.value)} className={`${field} mt-1.5`}>{REASONS.map(r => <option key={r}>{r}</option>)}</select>
            {reason === 'Other' && <input aria-label="Reason" value={other} onChange={e => setOther(e.target.value)} maxLength={200} className={`${field} mt-2`} placeholder="A short reason the student will read" />}
            <button type="button" onClick={reject} disabled={!!busy} className="mt-2.5 flex h-11 w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-edge font-bold text-danger disabled:opacity-50">
              {busy === 'reject' && <Loader2 size={16} className="animate-spin" aria-hidden />} Do not accept
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

export default function SharedPapers() {
  const ok = useRequireAdmin(['ADMIN']);
  const [tab, setTab] = useState<'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    api<Row[]>(`/admin/uploads?status=${tab}`).then(setRows).catch(e => { setRows([]); setError(e.message); });
  }, [tab]);
  useEffect(() => { if (ok) { setRows(null); load(); } }, [ok, load]);
  if (!ok) return null;

  const chip = (on: boolean) => `h-10 rounded-full border-[1.5px] px-4 text-[14px] font-bold ${on ? 'border-brand bg-brand text-white' : 'border-edge bg-card'}`;
  return (
    <main className="wide px-5 pt-[calc(16px+env(safe-area-inset-top))] pb-8">
      <Link href="/admin" aria-label="Back to admin" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full"><ArrowLeft size={24} aria-hidden /></Link>
      <h1 className="mt-2 text-2xl font-extrabold">Shared papers</h1>
      <p className="mt-1 text-sm text-muted">Papers students send in. Nothing is public until you approve it. Approving makes the paper, closes any requests for it and thanks the student with free downloads.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={chip(tab === 'PENDING')} onClick={() => setTab('PENDING')}>Waiting</button>
        <button type="button" className={chip(tab === 'APPROVED')} onClick={() => setTab('APPROVED')}>Added</button>
        <button type="button" className={chip(tab === 'REJECTED')} onClick={() => setTab('REJECTED')}>Not added</button>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger">{error}</p>}
      {rows === null && <div className="flex justify-center py-8 text-brand-ink"><Loader2 className="animate-spin" aria-label="Loading" /></div>}
      {rows?.length === 0 && !error && <p className="mt-4 rounded-[18px] border-[1.5px] border-dashed border-edge bg-card p-6 text-center text-[15px] text-muted">{tab === 'PENDING' ? 'Nothing waiting. All caught up.' : 'Nothing here yet.'}</p>}
      <ul className="cols-lg mt-4 flex flex-col gap-3">{rows?.map(u => <Item key={u.id} u={u} onDone={load} />)}</ul>
    </main>
  );
}
