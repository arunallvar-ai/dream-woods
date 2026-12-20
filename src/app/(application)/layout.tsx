import { AppShell } from '@/components/layout/app-shell';
import { ThemeProvider } from '@/components/layout/theme-provider';
import { requireContext } from '@/lib/auth/context';

export default async function ApplicationLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireContext();
  return (
    <ThemeProvider serverTheme={ctx.theme}>
      <a href="#main" className="sr-only z-[100] rounded-lg bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to content
      </a>
      <AppShell user={{ name: ctx.fullName, email: ctx.email, workspace: ctx.workspaceName }}>{children}</AppShell>
    </ThemeProvider>
  );
}
