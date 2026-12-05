'use client';
import { useState } from 'react';
import { Copy, Check, Mail, ExternalLink } from 'lucide-react';
import { useToast } from '@/lib/toast';
import { useSavedProfile } from '@/lib/useSavedProfile';

const field = 'h-[50px] w-full rounded-2xl border-[1.5px] border-edge bg-field px-4 text-[15px] text-ink placeholder:text-faint';
const TO = 'careers@ku.ac.ke';
const SUBJECT = 'ATTACHMENT LETTER';
const STUDENT_MAIL = /^[^\s@]+@students\.ku\.ac\.ke$/i;

// Writes the email that asks Career Development for the attachment letter. The email is sent from the student's own KU mailbox
// (so the office sees it is really them), and the student attaches their ID photo there. UniDesk never receives the ID or sends the email.
export default function AttachmentEmail() {
  const [v, setV] = useState({ name: '', adm: '', course: '', gender: 'Male', email: '' });
  const [made, setMade] = useState(false);
  const [copied, setCopied] = useState(false);
  const toast = useToast();
  const { save, loggedIn } = useSavedProfile(p => setV(prev => ({ ...prev, name: prev.name || p.name || '', adm: prev.adm || p.adm || '', course: prev.course || p.course || '', email: prev.email || (p.email && STUDENT_MAIL.test(p.email) ? p.email : '') })));
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setMade(false); setV(p => ({ ...p, [k]: e.target.value })); };

  const body = [
    'Dear Director,', '',
    'I am a student of Kenyatta University and I kindly request an attachment letter for my industrial attachment.', '',
    `Name: ${v.name.trim()}`, `Reg: ${v.adm.trim().toUpperCase()}`, `Course: ${v.course.trim()}`, `Gender: ${v.gender}`, '',
    'A photo of my student ID card is attached.', '',
    'Thank you.', v.name.trim(),
  ].join('\n');
  const enc = encodeURIComponent;
  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&authuser=${enc(v.email.trim())}&to=${enc(TO)}&su=${enc(SUBJECT)}&body=${enc(body)}`;
  const mailto = `mailto:${TO}?subject=${enc(SUBJECT)}&body=${enc(body)}`;

  const make = (e: React.FormEvent) => { e.preventDefault(); save({ name: v.name, adm: v.adm, course: v.course, email: v.email }); setMade(true); toast.ok('Your email is ready below'); };
  const copy = async () => {
    try { await navigator.clipboard.writeText(`To: ${TO}\nSubject: ${SUBJECT}\n\n${body}`); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { window.alert('Could not copy. Press and hold the email to select it.'); }
  };

  return (
    <>
      <form onSubmit={make} className="mt-5 flex flex-col gap-3.5">
        <p className="text-[14px] text-muted">Fill in your details and we write the email for you. You send it from your own KU student email, and attach a photo of your student ID there. {loggedIn ? 'Your details are remembered on this phone for next time.' : ''}</p>
        <label className="block"><span className="mb-1 block text-[13px] font-bold text-muted">Full name (as on your ID)</span><input value={v.name} onChange={set('name')} required autoComplete="name" className={field} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="mb-1 block text-[13px] font-bold text-muted">Registration number</span><input value={v.adm} onChange={set('adm')} required autoCapitalize="characters" placeholder="I163/1234/2022" className={field} /></label>
          <label className="block"><span className="mb-1 block text-[13px] font-bold text-muted">Gender</span><select value={v.gender} onChange={set('gender')} className={field}><option>Male</option><option>Female</option></select></label>
        </div>
        <label className="block"><span className="mb-1 block text-[13px] font-bold text-muted">Course</span><input value={v.course} onChange={set('course')} required placeholder="BSc (Mathematics and Computer Science)" className={field} /></label>
        <label className="block"><span className="mb-1 block text-[13px] font-bold text-muted">Your KU student email</span><input type="email" value={v.email} onChange={set('email')} required pattern="[^\s@]+@students\.ku\.ac\.ke" title="It ends with @students.ku.ac.ke" placeholder="1234.2022@students.ku.ac.ke" autoCapitalize="none" className={field} /></label>
        <button type="submit" className="h-[54px] rounded-2xl bg-amber text-[15px] font-extrabold text-navy-900">Write my email</button>
      </form>

      {made && (
        <section aria-label="Your email" className="mt-5">
          <div className="rounded-[18px] border-[1.5px] border-line bg-card p-4 text-[14px]">
            <p><span className="font-bold text-muted">To:</span> {TO}</p>
            <p className="mt-0.5"><span className="font-bold text-muted">Subject:</span> {SUBJECT}</p>
            <pre className="mt-3 whitespace-pre-wrap break-words font-sans leading-relaxed">{body}</pre>
          </div>
          <p className="mt-3 rounded-xl bg-amber-soft px-3.5 py-3 text-[14px] font-medium leading-relaxed text-amber-ink">Before you send: tap the paperclip in your email and attach a clear photo of the front of your student ID. We cannot attach it for you, and your ID never goes through UniDesk.</p>
          <div className="mt-3 flex flex-col gap-2.5">
            <a href={gmail} target="_blank" rel="noopener noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-brand font-bold text-white"><ExternalLink size={18} aria-hidden /> Open in Gmail with {v.email.trim() || 'my KU email'}</a>
            <a href={mailto} className="flex h-12 items-center justify-center gap-2 rounded-2xl border-[1.5px] border-edge bg-card font-bold"><Mail size={18} aria-hidden /> Open in my mail app</a>
            <button type="button" onClick={copy} className="flex h-12 items-center justify-center gap-2 rounded-2xl border-[1.5px] border-edge bg-card font-bold">{copied ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />} {copied ? 'Copied' : 'Copy the email'}</button>
          </div>
          <p className="mt-3 text-[13px] text-muted">The office replies to your student email with the letter as a PDF.</p>
        </section>
      )}
    </>
  );
}
