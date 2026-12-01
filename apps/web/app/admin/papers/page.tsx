'use client';
import SchoolDatalist, { SCHOOL_LIST_ID } from '@/components/SchoolDatalist';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, FileUp, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useRequireAdmin } from '@/lib/useRequireAdmin';
import { guessUnitCode, makePages, makePreview, readPaperHints } from '@/lib/pdfPreview';
import { useConfirm } from '@/lib/confirm';
import { AlertTriangle } from 'lucide-react';

const field = 'h-[50px] w-full rounded-2xl border-[1.5px] border-edge bg-field px-4 text-[15px] text-ink placeholder:text-faint';
const thisYear = new Date().getFullYear();

export default function UploadPaper() {
  const ok = useRequireAdmin();
  const confirm = useConfirm();
  const [hints, setHints] = useState<{ codes: string[]; years: number[] } | null>(null);
  const [existing, setExisting] = useState<{ id: string; unitCode: string; title: string; year: number; sitting: string | null; published: boolean }[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [unitCode, setUnitCode] = useState('');
  const [title, setTitle] = useState('');
  const [year, setYear] = useState(String(thisYear));
  const [sitting, setSitting] = useState('');
  const [school, setSchool] = useState('');
  const [aliases, setAliases] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  // Arriving from a paper request: fill in the unit and the school the students gave.
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const u = sp.get('unit'), sc = sp.get('school');
    if (u) setUnitCode(u.slice(0, 20).toUpperCase());
    if (sc) setSchool(sc.slice(0, 80));
  }, []);

  // Is this unit and year already in the library? Asked as the admin fills the form in.
  useEffect(() => {
    const code = unitCode.replace(/[\s-]+/g, '').toUpperCase();
    if (!/^[A-Z]{2,6}\d{2,5}[A-Z]?$/.test(code) || !year) { setExisting([]); return; }
    let alive = true;
    const t = setTimeout(() => {
      api<typeof existing>(`/admin/papers/check?code=${encodeURIComponent(code)}&year=${encodeURIComponent(year)}${sitting ? `&sitting=${encodeURIComponent(sitting)}` : ''}`).then(r => { if (alive) setExisting(r); }).catch(() => {});
    }, 300);
    return () => { alive = false; clearTimeout(t); };
  }, [unitCode, year, sitting]);

  if (!ok) return null;

  // What the first page of the PDF says, compared with what was typed. Only shown when the PDF has readable text.
  const typedCode = unitCode.replace(/[\s-]+/g, '').toUpperCase();
  const aliasCodes = aliases.toUpperCase().split(/[\s,;]+/).filter(Boolean).map(c => c.replace(/-/g, ''));
  const warnings: string[] = [];
  if (hints && hints.codes.length && typedCode && ![typedCode, ...aliasCodes].some(c => hints.codes.includes(c))) warnings.push(`The paper itself says ${hints.codes.join(' or ')}, but you typed ${typedCode}. If it is the same unit under another code, add that code under "other codes".`);
  if (hints && hints.years.length && year && !hints.years.includes(Number(year))) warnings.push(`The paper itself shows ${hints.years.join(' or ')}, but the year is set to ${year}.`);

  const pick = (f: File | null) => {
    setFile(f);
    setDone('');
    setHints(null);
    if (f) {
      readPaperHints(f).then(h => { setHints(h); setUnitCode(u => u || h.codes[0] || ''); });
      if (!unitCode) setUnitCode(guessUnitCode(f.name));
      if (!title) setTitle(f.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim());
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const problems = [...existing.map(x => `${x.unitCode} ${x.year}${x.sitting ? ' (' + x.sitting + ')' : ''} is already in the library as "${x.title}"${x.published ? '' : ' (hidden)'}.`), ...warnings];
    if (problems.length && !(await confirm({ title: 'Upload anyway?', body: problems.join(' '), label: 'Upload anyway', keep: 'Go back' }))) return;
    setBusy(true);
    setError('');
    setDone('');
    try {
      const form = new FormData();
      form.append('file', file);
      const preview = await makePreview(file); // null if it cannot be made; the paper still uploads
      if (preview) form.append('preview', preview, 'preview.jpg');
      const pages = await makePages(file); // every page as an image, so students can read it in the app
      pages.forEach((b, i) => form.append('pages', b, `${i + 1}.jpg`));
      form.append('unitCode', unitCode);
      form.append('title', title);
      form.append('year', year);
      if (sitting) form.append('sitting', sitting);
      if (school) form.append('school', school);
      if (aliases.trim()) form.append('aliases', aliases.trim());
      await api('/admin/papers', 'POST', form);
      setDone(`${unitCode.toUpperCase()} ${year} uploaded with ${pages.length} readable page${pages.length === 1 ? '' : 's'}${pages.length ? '' : ' (pages could not be made, so students only see the first-page preview)'}.`);
      // Keep the year, sitting and school for the next upload; clear the rest.
      setFile(null);
      setUnitCode('');
      setTitle('');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="px-5 pt-[calc(16px+env(safe-area-inset-top))] pb-8">
      <Link href="/admin" aria-label="Back to admin" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full"><ArrowLeft size={24} aria-hidden /></Link>
      <div className="mt-2 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Upload a paper</h1>
        <Link href="/admin/papers/manage" className="inline-flex h-10 items-center rounded-xl border-[1.5px] border-edge bg-card px-4 text-[13px] font-bold">Manage papers</Link>
      </div>

      <form onSubmit={submit} className="mt-5 flex flex-col gap-3.5">
        <label className="flex min-h-[96px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[18px] border-2 border-dashed border-edge bg-card p-4 text-center">
          <FileUp size={26} className="text-brand-ink" aria-hidden />
          <span className="text-[15px] font-bold">{file ? file.name : 'Choose the PDF'}</span>
          <span className="text-xs text-muted">PDF, up to 20 MB</span>
          <input type="file" accept="application/pdf" className="sr-only" onChange={e => pick(e.target.files?.[0] ?? null)} />
        </label>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="unit" className="text-[13px] font-bold">Unit code</label>
          <input id="unit" value={unitCode} onChange={e => setUnitCode(e.target.value)} placeholder="ICS2201" autoCapitalize="characters" required className={field} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="title" className="text-[13px] font-bold">Title</label>
          <input id="title" value={title} onChange={e => setTitle(e.target.value)} placeholder="Introduction to Programming" required className={field} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="year" className="text-[13px] font-bold">Year</label>
            <input id="year" type="number" inputMode="numeric" min={1990} max={2100} value={year} onChange={e => setYear(e.target.value)} required className={field} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="sitting" className="text-[13px] font-bold">Sitting <span className="font-medium text-muted">(optional)</span></label>
            <input id="sitting" value={sitting} onChange={e => setSitting(e.target.value)} placeholder="End of semester" className={field} />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="aliases" className="text-[13px] font-bold">Same unit under other codes <span className="font-medium text-muted">(optional)</span></label>
          <input id="aliases" value={aliases} onChange={e => setAliases(e.target.value)} placeholder="e.g. SMA310, SMA320" className={field} />
          <p className="text-[12px] text-muted">Other schools use different codes for the same unit. Students searching or asking for these codes will find this paper.</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="school" className="text-[13px] font-bold">School <span className="font-medium text-muted">(optional)</span></label>
          <input id="school" list={SCHOOL_LIST_ID} value={school} onChange={e => setSchool(e.target.value)} placeholder="Choose or type a school" className={field} />
          <SchoolDatalist />
        </div>

        {(existing.length > 0 || warnings.length > 0) && (
          <div role="status" className="flex flex-col gap-1.5 rounded-xl bg-amber-soft px-3.5 py-2.5 text-[13px] font-medium text-amber-ink">
            {existing.map(x => <p key={x.id} className="flex items-start gap-2"><AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden /> <span>We already have {x.unitCode} {x.year}{x.sitting ? ` (${x.sitting})` : ''}: “{x.title}”{x.published ? '' : ' (hidden)'}. Uploading it again will make a duplicate.</span></p>)}
            {warnings.map(w => <p key={w} className="flex items-start gap-2"><AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden /> <span>{w}</span></p>)}
          </div>
        )}
        {error && <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger">{error}</p>}
        {done && <p role="status" className="flex items-center gap-2 rounded-xl bg-ok-soft px-3.5 py-2.5 text-sm font-medium text-ok"><Check size={18} aria-hidden /> {done}</p>}

        <button type="submit" disabled={busy || !file} className="flex h-[54px] items-center justify-center gap-2 rounded-2xl bg-brand text-base font-bold text-white disabled:opacity-60">
          {busy && <Loader2 size={20} className="animate-spin" aria-hidden />}
          Upload paper
        </button>
        <p className="text-center text-[13px] text-muted">If students asked for this unit, their requests are marked as done automatically.</p>
      </form>
    </main>
  );
}
