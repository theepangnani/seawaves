type RuledListProps = { items: readonly { title: string; text?: string }[] };

/** Short, equal topics under a heavy rule. For topics that don't link anywhere; use Card when they do. */
export function RuledList({ items }: RuledListProps) {
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {items.map(({ title, text }) => (
        <li key={title} className="border-t-4 border-heading pt-3">
          <h3 className="text-xl">{title}</h3>
          {text && <p className="text-ink-muted">{text}</p>}
        </li>
      ))}
    </ul>
  );
}
