'use client';
// One row of pill buttons that scrolls sideways (no wrapping), used for sorting and filtering in the admin pages.
export default function ChipRow<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {options.map(o => (
        <button key={o.id} type="button" onClick={() => onChange(o.id)} aria-pressed={value === o.id}
          className={`h-10 shrink-0 whitespace-nowrap rounded-full border-[1.5px] px-4 text-[14px] font-bold ${value === o.id ? 'border-brand bg-brand text-white' : 'border-edge bg-card text-ink'}`}>{o.label}</button>
      ))}
    </div>
  );
}

// Several groups of buttons (for example a filter and a sort order) in one scrolling row, with a thin divider between the groups.
type Group = { label: string; options: { id: string; label: string }[]; value: string; onChange: (v: string) => void };
export function ChipGroups({ groups, label }: { groups: Group[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {groups.map((g, gi) => (
        <div key={g.label} role="group" aria-label={g.label} className="flex shrink-0 items-center gap-2">
          {gi > 0 && <span className="mx-1 h-6 w-px shrink-0 bg-line" aria-hidden />}
          {g.options.map(o => (
            <button key={o.id} type="button" onClick={() => g.onChange(o.id)} aria-pressed={g.value === o.id}
              className={`h-10 shrink-0 whitespace-nowrap rounded-full border-[1.5px] px-4 text-[14px] font-bold ${g.value === o.id ? 'border-brand bg-brand text-white' : 'border-edge bg-card text-ink'}`}>{o.label}</button>
          ))}
        </div>
      ))}
    </div>
  );
}
