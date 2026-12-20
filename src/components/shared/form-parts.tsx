'use client';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DialogClose, DialogFooter } from '@/components/ui/dialog';
import { cn } from '@/lib/utils/cn';

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex animate-fade-up items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-3 text-sm font-medium text-danger">
      <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
      {message}
    </div>
  );
}

export function FormActions({
  submitLabel,
  busy,
  inDialog,
  onCancel,
  className,
}: {
  submitLabel: string;
  busy: boolean;
  inDialog?: boolean;
  onCancel?: () => void;
  className?: string;
}) {
  const buttons = (
    <>
      {inDialog ? (
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={busy}>
            Cancel
          </Button>
        </DialogClose>
      ) : onCancel ? (
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      ) : null}
      <Button type="submit" loading={busy}>
        {busy ? 'Saving…' : submitLabel}
      </Button>
    </>
  );
  return inDialog ? <DialogFooter>{buttons}</DialogFooter> : <div className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}>{buttons}</div>;
}

export function FormSection({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0">
      {/* A <legend> is taken out of flow by browsers, so it can't be stacked with siblings reliably.
          The heading lives in a normal block (aria-labelled by the fieldset) and the legend stays for AT. */}
      <legend className="sr-only">{title}</legend>
      <div aria-hidden className="mb-4">
        <p className="text-sm font-extrabold">{title}</p>
        {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
      </div>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </fieldset>
  );
}

export function SegmentedControl<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-surface p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'min-h-9 rounded-lg px-3 text-[13px] font-bold transition-all active:scale-[0.98]',
            value === o.value ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
