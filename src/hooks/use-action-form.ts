'use client';
import * as React from 'react';
import { toast } from 'sonner';
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import type { ActionResult } from '@/lib/validations/schemas';

/**
 * Wires a React Hook Form to a server action:
 *  - client-side Zod validation runs first (instant feedback),
 *  - the RAW form values are sent (the server re-validates; it never trusts the browser),
 *  - the submit button stays busy until the server answers (no double submit),
 *  - server field errors are mapped back onto the form,
 *  - success is only announced after the database confirmed the change.
 */
export function useActionForm<T extends FieldValues, R = unknown>(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  form: UseFormReturn<T, any, any>,
  action: (values: T) => Promise<ActionResult<R>>,
  opts: { onSuccess?: (res: Extract<ActionResult<R>, { ok: true }>) => void } = {},
) {
  const [formError, setFormError] = React.useState<string | null>(null);
  const inFlight = React.useRef(false);

  const run = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setFormError(null);
    try {
      const res = await action(form.getValues() as T);
      if (res.ok) {
        if (res.message) toast.success(res.message);
        opts.onSuccess?.(res);
      } else {
        setFormError(res.error);
        for (const [k, msg] of Object.entries(res.fieldErrors ?? {})) {
          form.setError(k as Path<T>, { type: 'server', message: msg });
        }
        if (!res.fieldErrors) toast.error(res.error);
      }
    } catch {
      setFormError('Could not reach the server. Nothing was saved — please try again.');
    } finally {
      inFlight.current = false;
    }
  };
  const submit = (e?: React.BaseSyntheticEvent) => form.handleSubmit(run)(e);

  return { submit, formError, clearError: () => setFormError(null) };
}
