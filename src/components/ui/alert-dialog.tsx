'use client';
import * as React from 'react';
import { AlertDialog as AD } from 'radix-ui';
import { cn } from '@/lib/utils/cn';
import { buttonVariants } from './button';

export const AlertDialog = AD.Root;
export const AlertDialogTrigger = AD.Trigger;

export function AlertDialogContent({ className, children, ...props }: React.ComponentProps<typeof AD.Content>) {
  return (
    <AD.Portal>
      <AD.Overlay className="fixed inset-0 z-[60] animate-overlay-in bg-black/60 backdrop-blur-[2px]" />
      <AD.Content
        className={cn(
          'fixed inset-x-3 bottom-3 z-[60] flex animate-sheet-in flex-col gap-4 rounded-3xl border border-border bg-card p-5 text-card-foreground shadow-[var(--shadow-pop)] outline-none',
          'sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:animate-pop-in',
          className,
        )}
        {...props}
      >
        {children}
      </AD.Content>
    </AD.Portal>
  );
}
export const AlertDialogTitle = ({ className, ...props }: React.ComponentProps<typeof AD.Title>) => (
  <AD.Title className={cn('text-lg font-extrabold tracking-tight', className)} {...props} />
);
export const AlertDialogDescription = ({ className, ...props }: React.ComponentProps<typeof AD.Description>) => (
  <AD.Description className={cn('text-sm text-muted-foreground', className)} {...props} />
);
export const AlertDialogFooter = ({ className, ...props }: React.ComponentProps<'div'>) => (
  <div className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)} {...props} />
);
export const AlertDialogCancel = ({ className, ...props }: React.ComponentProps<typeof AD.Cancel>) => (
  <AD.Cancel className={cn(buttonVariants({ variant: 'outline' }), className)} {...props} />
);
export const AlertDialogAction = ({ className, ...props }: React.ComponentProps<typeof AD.Action>) => (
  <AD.Action className={cn(buttonVariants({ variant: 'danger' }), className)} {...props} />
);
