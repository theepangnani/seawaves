import type { ComponentProps } from 'react';
import { cx } from '@/lib/cx';

/**
 * A plain data table. On a phone keep two or three columns: give the others `hidden sm:table-cell` and repeat
 * what matters under the first one with `sm:hidden`. `label` is read out as the table's name.
 */
export function Table({ label, className, children, ...rest }: ComponentProps<'table'> & { label: string }) {
  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <table {...rest} aria-label={label} className={cx('w-full border-collapse text-left', className)}>
        {children}
      </table>
    </div>
  );
}

export function Th({ className, ...rest }: ComponentProps<'th'>) {
  return <th scope="col" {...rest} className={cx('bg-tint px-4 py-3 text-sm font-bold text-heading', className)} />;
}

export function Td({ className, ...rest }: ComponentProps<'td'>) {
  return <td {...rest} className={cx('border-t border-line px-4 py-3 align-top wrap-anywhere', className)} />;
}
