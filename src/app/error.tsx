'use client';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function GlobalRouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center px-5">
      <div role="alert" className="max-w-sm text-center">
        <h1 className="text-xl font-extrabold">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted-foreground">The page could not be loaded. Your data is safe. {error.digest ? `Reference: ${error.digest}` : ''}</p>
        <Button onClick={reset} className="mt-6">
          <RotateCcw /> Try again
        </Button>
      </div>
    </main>
  );
}
