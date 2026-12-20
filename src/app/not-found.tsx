import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-5">
      <div className="max-w-sm text-center">
        <p className="text-6xl font-extrabold text-primary">404</p>
        <h1 className="mt-2 text-xl font-extrabold">We couldn&apos;t find that page</h1>
        <p className="mt-2 text-sm text-muted-foreground">The record may have been removed, or the link is incorrect.</p>
        <Button asChild className="mt-6">
          <Link href="/dashboard">Back to Dashboard</Link>
        </Button>
      </div>
    </main>
  );
}
