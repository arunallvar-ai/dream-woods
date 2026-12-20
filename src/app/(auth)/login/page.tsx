import type { Metadata } from 'next';
import { LoginForm } from '@/components/auth/login-form';
import { Wordmark } from '@/components/layout/logo';
import { ThemeProvider } from '@/components/layout/theme-provider';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <ThemeProvider>
      <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
        <section className="hero-card relative hidden overflow-hidden !rounded-none p-12 lg:flex lg:flex-col lg:justify-between" aria-hidden>
          <div className="absolute -right-24 -top-24 size-96 rounded-full bg-white/5" />
          <div className="absolute -bottom-32 -left-16 size-[28rem] rounded-full bg-black/10" />
          <Wordmark className="relative [&_p]:text-white" subtitle />
          <div className="relative max-w-md">
            <p className="text-4xl font-extrabold leading-tight tracking-tight">Every project. Every rupee. Always clear.</p>
            <p className="mt-4 text-base text-white/90">Clients, proposals, additional work, collections and expenses — one calm place for the whole business.</p>
          </div>
          <p className="relative text-sm text-white/80">Private to the Dream Woods team.</p>
        </section>
        <section className="flex items-center justify-center px-5 py-10">
          <div className="w-full max-w-sm">
            <Wordmark className="mb-8 lg:hidden" subtitle />
            <h1 className="text-3xl font-extrabold tracking-tight">Welcome back</h1>
            <p className="mb-7 mt-1.5 text-sm text-muted-foreground">Sign in to manage your projects and finances.</p>
            <LoginForm next={next} linkError={error === 'link'} />
          </div>
        </section>
      </main>
    </ThemeProvider>
  );
}
