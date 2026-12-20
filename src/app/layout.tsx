import type { Metadata, Viewport } from 'next';
import { Toaster } from 'sonner';
import '@fontsource-variable/manrope';
import './globals.css';
import { themeInitScript } from '@/components/layout/theme-provider';
import { MotionProvider } from '@/components/layout/motion-provider';

export const metadata: Metadata = {
  title: { default: 'Dream Woods', template: '%s · Dream Woods' },
  description: 'Interior project and financial management for Dream Woods.',
  applicationName: 'Dream Woods',
  robots: { index: false, follow: false },
};

// NOTE: zoom is intentionally NOT restricted — browser accessibility zoom must keep working.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f6ef' },
    { media: '(prefers-color-scheme: dark)', color: '#081c16' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-dvh antialiased">
        <MotionProvider>{children}</MotionProvider>
        <Toaster position="top-center" richColors closeButton toastOptions={{ classNames: { toast: '!rounded-2xl !font-sans' } }} />
      </body>
    </html>
  );
}
