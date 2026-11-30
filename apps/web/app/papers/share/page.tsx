'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, FileUp, Loader2, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import { SCHOOL_KEY } from '@/lib/schools';
import { guessUnitCode, readUnitCodes } from '@/lib/pdfPreview';
import SchoolDatalist, { SCHOOL_LIST_ID } from '@/components/SchoolDatalist';

const field = 'h-[50px] w-full rounded-2xl border-[1.5px] border-edge bg-field px-4 text-[15px] text-ink placeholder:text-faint';
const SITTINGS = ['End of semester', 'CAT', 'Supplementary', 'Other'];
const MAX = 15 * 1024 * 1024;
const norm = (v: string) => v.toUpperCase().replace(/[\s-]+/g, '');
const CODE_RE = /^[A-Z]{2,6}\d{2,5}[A-Z]?$/;
type Check = { status: 'OK' | 'EXISTS' | 'PENDING'; paperId?: string; message?: string };
type Mine = { approved: number; bonus: number; perPaper: number; cap: number };

// A student shares a past paper. It goes to the admin to check; nothing appears in the library until then.
export default function SharePaper() {
  const { user, ready } = useAuth();
  const toast = useToast();
  const thisYear = new Date().getFullYear();
  const [file, setFile] = useState<File | null>(null);
  const [code, setCode] = useState('');
  const [year, setYear] = useState('');
  const [sitting, setSitting] = useState('');
  const [school, setSchool] = useState('');
  const [title, setTitle] = useState('');
  const [agree, setAgree] = useState(false);
  const [detected, setDetected] = useState<string[]>([]);
  const [check, setCheck] = useState<Check | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [mine, setMine] = useState<Mine | null>(null);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const u = sp.get('unit');
    if (u) setCode(u.slice(0, 20).toUpperCase());
    let sc = '';
    try { sc = localStorage.getItem(SCHOOL_KEY) || ''; } catch {}
    setSchool(sc);
  }, []);
  useEffect(() => { if (user?.school && !school) setSchool(user.school); }, [user]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (user) api<Mine>('/uploads/mine').then(setMine).catch(() => {}); }, [user]);

  // Ask the server whether we already have this paper, as soon as unit, year and sitting are filled in.
  const c = norm(code);
  useEffect(() => {
    setCheck(null);
    if (!CODE_RE.test(c) || !year || !sitting || !user) return;
    let live = true;
    const t = setTimeout(() => {
      api<Check>(`/uploads/check?unitCode=${encodeURIComponent(c)}&year=${year}&sitting=${encodeURIComponent(sitting)}`).then(r => { if (live) setCheck(r); }).catch(() => {});
    }, 400);
    return () => { live = false; clearTimeout(t); };
  }, [c, year, sitting, user]);

  const mismatch = useMemo(() => detected.length > 0 && CODE_RE.test(c) && !detected.includes(c), [detected, c]);

  const pick = async (f: File | null) => {
    setError('');
    if (!f) { setFile(null); setDetected([]); return; }
    if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') { setError('Please choose a PDF file.'); return; }
    if (f.size > MAX) { setError('That file is bigger than 15 MB. Please send a smaller PDF.'); return; }
    setFile(f);
    const codes = await readUnitCodes(f); // read in this phone's browser; only a hint
    setDetected(codes);
    if (!code) setCode(guessUnitCode(f.name) || codes[0] || '');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || busy) return;
    if (!CODE_RE.test(c)) { setError('Enter a unit code like ICS2201.'); return; }
    setBusy(true); setError('');
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('unitCode', c);
      form.append('year', year);
      form.append('sitting', sitting);
      if (school.trim()) form.append('school', school.trim());
      if (title.trim()) form.append('title', title.trim());
      const hint = detected.includes(c) ? c : detected[0] || '';
      if (hint) form.append('detected', hint);
      await api('/uploads', 'POST', form);
      setSent(true);
      toast.ok('Sent for checking. Thank you!');
    } catch (err: any) { setError(err.message); } finally { setBusy(false); }
  };

  const again = () => { setSent(false); setFile(null); setCode(''); setTitle(''); setDetected([]); setAgree(false); setCheck(null); if (user) api<Mine>('/uploads/mine').then(setMine).catch(() => {}); };
  const blocked = check && check.status !== 'OK';
  const years = Array.from({ length: thisYear - 2009 }, (_, i) => String(thisYear - i));

  return (
    <main className="px-5 pt-[calc(16px+env(safe-area-inset-top))] pb-10 lg:mx-auto lg:max-w-xl">
      <Link href="/papers" aria-label="Back to papers" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full"><ArrowLeft size={24} aria-hidden /></Link>
      <h1 className="mt-2 text-2xl font-extrabold">Share a paper</h1>
      <p className="mt-1 text-[14px] leading-relaxed text-muted">
        Have a past paper we don’t? Send it in. Once we have checked it, other students can use it{mine ? ` and you get ${mine.perPaper} more free downloads (up to ${mine.cap}).` : ' and you get free downloads.'}
      </p>

      {ready && !user && (
        <div className="mt-5 rounded-[18px] border-[1.5px] border-line bg-card p-5 text-center">
          <p className="text-[15px] font-bold">Sign in to share a paper</p>
          <p className="mt-1 text-sm text-muted">We need to know who to thank.</p>
          <Link href="/login?next=/papers/share" className="mt-4 inline-flex h-12 items-center rounded-2xl bg-brand px-6 font-bold text-white">Sign in</Link>
        </div>
      )}

      {user && sent && (
        <div className="mt-6 rounded-[18px] border-[1.5px] border-line bg-card p-6 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand-ink"><Check size={28} aria-hidden /></span>
          <p className="mt-4 text-[17px] font-extrabold">Thank you!</p>
          <p className="mt-1 text-[14px] leading-relaxed text-muted">We will check your paper. You can see how it is doing on your Account page{mine ? `, and when it is added you get ${mine.perPaper} more free downloads` : ''}.</p>
          <button type="button" onClick={again} className="mt-5 h-12 w-full rounded-2xl bg-brand font-bold text-white">Share another paper</button>
          <Link href="/papers" className="mt-3 block text-sm font-bold text-brand-ink">Back to papers</Link>
        </div>
      )}

      {user && !sent && (
        <form onSubmit={submit} className="mt-5 flex flex-col gap-3.5">
          <label className="flex min-h-[96px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[18px] border-2 border-dashed border-edge bg-card p-4 text-center">
            <FileUp size={26} className="text-brand-ink" aria-hidden />
            <span className="max-w-full break-words text-[15px] font-bold">{file ? file.name : 'Choose the PDF'}</span>
            <span className="text-xs text-muted">PDF, up to 15 MB. A clear copy of the whole paper.</span>
            <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={e => pick(e.target.files?.[0] ?? null)} />
          </label>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="sh-code" className="text-[13px] font-bold">Unit code</label>
            <input id="sh-code" value={code} onChange={e => setCode(e.target.value)} placeholder="e.g. ICS2201" autoCapitalize="characters" required className={field} />
            {mismatch && (
              <p className="rounded-xl bg-amber-soft px-3.5 py-2.5 text-[13px] font-medium leading-relaxed text-amber-ink">
                Page 1 of your paper mentions <b>{detected[0]}</b>. Is <b>{c}</b> the right code?{' '}
                <button type="button" onClick={() => setCode(detected[0])} className="font-bold underline">Use {detected[0]}</button>
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="sh-year" className="text-[13px] font-bold">Year of the exam</label>
              <select id="sh-year" value={year} onChange={e => setYear(e.target.value)} required className={field}>
                <option value="">Choose</option>
                {years.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="sh-sit" className="text-[13px] font-bold">Which exam</label>
              <select id="sh-sit" value={sitting} onChange={e => setSitting(e.target.value)} required className={field}>
                <option value="">Choose</option>
                {SITTINGS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          {check && check.status !== 'OK' && (
            <p role="status" className="rounded-xl bg-amber-soft px-3.5 py-2.5 text-[14px] font-medium leading-relaxed text-amber-ink">
              {check.message}{' '}
              {check.status === 'EXISTS' && check.paperId && <Link href={`/papers/${check.paperId}`} className="font-bold underline">View it</Link>}
            </p>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="sh-school" className="text-[13px] font-bold">School <span className="font-medium text-muted">(optional)</span></label>
            <input id="sh-school" list={SCHOOL_LIST_ID} value={school} onChange={e => setSchool(e.target.value)} maxLength={80} placeholder="Choose or type a school" className={field} />
            <SchoolDatalist />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="sh-title" className="text-[13px] font-bold">Name of the unit <span className="font-medium text-muted">(optional)</span></label>
            <input id="sh-title" value={title} onChange={e => setTitle(e.target.value)} maxLength={150} placeholder="e.g. Real Analysis" className={field} />
          </div>

          <label className="flex items-start gap-3 rounded-2xl border-[1.5px] border-line bg-card p-3.5 text-[13px] leading-relaxed">
            <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#1B3A8A]" />
            <span>I am allowed to share this paper, and it does not show my name, registration number or handwritten answers.</span>
          </label>

          {error && <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger">{error}</p>}

          <button type="submit" disabled={busy || !file || !agree || !year || !sitting || !!blocked} className="flex h-[54px] items-center justify-center gap-2 rounded-2xl bg-brand text-base font-bold text-white disabled:opacity-50">
            {busy && <Loader2 size={20} className="animate-spin" aria-hidden />}
            Send for checking
          </button>
          <p className="flex items-center justify-center gap-1.5 text-center text-[12px] text-muted"><ShieldCheck size={14} aria-hidden /> Only the UniDesk team can open your file until it is approved.</p>
        </form>
      )}
    </main>
  );
}
