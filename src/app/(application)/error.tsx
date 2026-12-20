'use client';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function SectionError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="surface-card mx-auto mt-10 max-w-md p-8 text-center">
      <h2 className="text-lg font-extrabold">We couldn&apos;t load this section</h2>
      <p className="mt-2 text-sm text-muted-foreground">Check your connection and try again. Nothing has been changed. {error.digest ? `(Ref ${error.digest})` : ''}</p>
      <Button onClick={reset} className="mt-5">
        <RotateCcw /> Retry
      </Button>
    </div>
  );
}
