const SEASONS = [
  { name: 'Summer', months: 'May to September', surface: 'light', className: 'bg-accent' },
  { name: 'Winter', months: 'October to April', surface: 'navy', className: 'bg-tint-soft' },
] as const;

/** The club's two seasons. For a navy Section. */
export function Seasons() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {SEASONS.map(({ name, months, surface, className }) => (
        <li key={name} data-surface={surface} className={`rounded-lg p-6 ${className}`}>
          <h3 className="text-2xl">{name}</h3>
          <p className="text-lg font-semibold">{months}</p>
        </li>
      ))}
    </ul>
  );
}
