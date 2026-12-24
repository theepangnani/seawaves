import { NavBar } from './ui/NavBar';

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/programs', label: 'Programs' },
  { href: '/teams', label: 'Teams & Seasons' },
  { href: '/workshops', label: 'Workshops' },
  { href: '/events', label: 'Events' },
  { href: '/contact', label: 'Contact' },
] as const;

export function Nav() {
  return <NavBar label="Main" links={LINKS} brand="Seawaves Academy" />;
}
