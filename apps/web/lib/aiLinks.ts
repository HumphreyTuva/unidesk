// Buttons shown under an assistant answer, chosen from the words in the question and the answer. They only ever point to pages inside the app.
export type AiLink = { label: string; href: string };

const RULES: { test: RegExp; link: AiLink }[] = [
  { test: /timetable|ratiba|lecture|\bclass(es)?\b|\bexam time|clash|\bdarasa/i, link: { label: 'Open my timetable', href: '/guide/timetable' } },
  { test: /call[- ]?off|defer|semester off|ahirisha/i, link: { label: 'Call off a semester', href: '/guide/call-off' } },
  { test: /attachment|internship|practicum|industrial/i, link: { label: 'Get an attachment letter', href: '/guide/procedures/attachment-letter' } },
  { test: /graduat/i, link: { label: 'Apply for graduation', href: '/guide/procedures/graduation' } },
  { test: /late (unit )?registration|register (my )?units late/i, link: { label: 'Late unit registration', href: '/guide/procedures/late-unit-registration' } },
  { test: /unit registration|register (my |your )?units|register units/i, link: { label: 'Register your units', href: '/guide/procedures/unit-registration' } },
  { test: /resume (my )?studies|resuming/i, link: { label: 'Resume studies', href: '/guide/procedures/resume-studies' } },
  { test: /missed (an? |my )?exam|special exam|supplementary/i, link: { label: 'Missed exams', href: '/guide/procedures/missed-exams' } },
  { test: /student id|\bid card/i, link: { label: 'Replace your student ID', href: '/guide/procedures/student-id-replacement' } },
  { test: /corporate email|portal password|forgot.*password|reset.*password/i, link: { label: 'Recover your email or password', href: '/guide/procedures/corporate-email-recovery' } },
  { test: /grace period|more time to pay|clear (my )?fees/i, link: { label: 'Grace period for fees', href: '/guide/procedures/fee-grace-period' } },
  { test: /late (fee )?payment|late fees?/i, link: { label: 'Late fee payment', href: '/guide/procedures/late-fee-payment' } },
  { test: /extra units|retake/i, link: { label: 'Extra units or retakes', href: '/guide/procedures/extra-units' } },
  { test: /eduroam|wi-?fi/i, link: { label: 'Connect to KU Wi-Fi', href: '/guide/procedures/eduroam-wifi' } },
  { test: /remark/i, link: { label: 'Apply for remarking', href: '/guide/procedures/remarking' } },
  { test: /missing marks?|\be grade/i, link: { label: 'Missing marks', href: '/guide/procedures/missing-marks' } },
  { test: /\bvenue\b|where is (the )?(room|hall|lab)|\broom\b|lecture hall|building/i, link: { label: 'Find a venue', href: '/guide/venues' } },
  { test: /\boffice\b|registrar|finance|bursary|transcript/i, link: { label: 'Important KU offices', href: '/guide/offices' } },
  { test: /past papers?|exam papers?/i, link: { label: 'Past papers', href: '/papers' } },
];

// Up to three buttons. The question counts first, then the answer (which often names the right page, for example "Guide > Timetable").
export function suggestLinks(question: string, answer: string): AiLink[] {
  const out: AiLink[] = [];
  for (const text of [question, answer]) {
    for (const r of RULES) {
      if (out.length >= 3) return out;
      if (r.test.test(text) && !out.some(l => l.href === r.link.href)) out.push(r.link);
    }
  }
  return out;
}
