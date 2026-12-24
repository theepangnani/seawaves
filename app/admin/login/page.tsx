import type { Metadata } from 'next';
import Image from 'next/image';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: PageProps<'/admin/login'>) {
  const { error } = await searchParams;
  return (
    <main id="main" tabIndex={-1}>
      <PageHeader
        title="Sign in"
        intro="For Seawaves Academy admins."
        action={<Image src="/logo.png" alt="Seawaves Academy" width={96} height={96} loading="eager" />}
      />
      <Section width="form">
        <LoginForm linkFailed={error === 'link'} />
      </Section>
    </main>
  );
}
