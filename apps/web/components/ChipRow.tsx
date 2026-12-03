'use client';
// One row of pill buttons that scrolls sideways (no wrapping), used for sorting and filtering in the admin pages.
export default function ChipRow<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {options.map(o => (
        <button key={o.id} type="button" onClick={() => onChange(o.id)} aria-pressed={value === o.id}
          className={`h-10 shrink-0 whitespace-nowrap rounded-full border-[1.5px] px-4 text-[14px] font-bold ${value === o.id ? 'border-brand bg-brand text-white' : 'border-edge bg-card text-ink'}`}>{o.label}</button>
      ))}
    </div>
  );
}
