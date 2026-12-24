import { Button } from './ui/Button';
import { NavBar } from './ui/NavBar';

const LINKS = [
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/programs', label: 'Programs' },
  { href: '/admin/enrollments', label: 'Enrollments' },
  { href: '/admin/inquiries', label: 'Inquiries' },
  { href: '/admin/privacy', label: 'Privacy' },
  { href: '/admin/audit', label: 'Audit log' },
] as const;

export function AdminNav() {
  return (
    <NavBar
      label="Admin"
      links={LINKS}
      brand="Seawaves Admin"
      end={
        // The route handler ships with sign-in (stream S2). POST, so a link or prefetch can't sign anyone out.
        <form action="/auth/signout" method="post" className="border-t border-line py-3 lg:border-0 lg:py-0">
          <Button type="submit" variant="secondary">Sign out</Button>
        </form>
      }
    />
  );
}
