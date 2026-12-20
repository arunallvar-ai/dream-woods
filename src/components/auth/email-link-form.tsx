'use client';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/shared/form-field';
import { requestSignInLinkAction, verifySignInCodeAction } from '@/features/authentication/actions';
import { emailLinkSchema, signInCodeSchema, type EmailLinkInput } from '@/lib/validations/schemas';

// The email is already known at this step; only the code is typed.
const codeOnlySchema = signInCodeSchema.pick({ code: true });
type CodeOnlyInput = { code: string };

type Step = 'email' | 'code';

function ErrorBanner({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="flex animate-fade-up items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-3 text-sm font-medium text-danger">
      <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
      {children}
    </div>
  );
}

export function EmailLinkForm({ next }: { next?: string }) {
  const [step, setStep] = React.useState<Step>('email');
  const [email, setEmail] = React.useState('');
  const [sent, setSent] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const emailForm = useForm<EmailLinkInput>({ resolver: zodResolver(emailLinkSchema), defaultValues: { email: '' }, mode: 'onTouched' });
  const codeForm = useForm<CodeOnlyInput>({ resolver: zodResolver(codeOnlySchema), defaultValues: { code: '' }, mode: 'onTouched' });

  const sendLink = emailForm.handleSubmit(async (values) => {
    setFormError(null);
    const res = await requestSignInLinkAction(values, next);
    if (!res.ok) {
      setFormError(res.error);
      for (const [k, msg] of Object.entries(res.fieldErrors ?? {})) emailForm.setError(k as keyof EmailLinkInput, { message: msg });
      return;
    }
    setEmail(values.email.trim());
    setSent(true);
    setStep('code');
  });

  // "I already have a code": validate the email first, then move to the code step without sending anything.
  async function haveCode() {
    setFormError(null);
    if (!(await emailForm.trigger('email'))) return;
    setEmail(emailForm.getValues('email').trim());
    setSent(false);
    setStep('code');
  }

  const verify = codeForm.handleSubmit(async (values) => {
    setFormError(null);
    // verifySignInCodeAction redirects on success; it only returns when the code was wrong.
    const res = await verifySignInCodeAction({ email, code: values.code }, next);
    if (res && !res.ok) {
      setFormError(res.error);
      for (const [k, msg] of Object.entries(res.fieldErrors ?? {})) if (k === 'code') codeForm.setError('code', { message: msg });
    }
  });

  if (step === 'code') {
    const { errors, isSubmitting } = codeForm.formState;
    return (
      <form onSubmit={verify} noValidate className="flex flex-col gap-4" aria-label="Code sign-in">
        {sent && (
          <div role="status" className="flex items-start gap-2.5 rounded-xl bg-surface px-3.5 py-3 text-sm text-foreground">
            <MailCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
            <p>
              If <strong className="break-all font-semibold">{email}</strong> has an account, we have emailed a sign-in link. Open it on this device, or enter the code from the email below.
            </p>
          </div>
        )}
        {!sent && (
          <p className="text-sm text-muted-foreground">
            Enter the code that was emailed to <strong className="break-all font-semibold text-foreground">{email}</strong>.
          </p>
        )}
        {formError && <ErrorBanner>{formError}</ErrorBanner>}
        <FormField name="code" label="Sign-in code" error={errors.code?.message}>
          {(p) => <Input inputMode="numeric" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} maxLength={10} placeholder="123456" {...p} {...codeForm.register('code')} />}
        </FormField>
        <Button type="submit" size="lg" loading={isSubmitting}>
          {isSubmitting ? 'Verifying…' : 'Verify code'}
        </Button>
        <button
          type="button"
          onClick={() => {
            setStep('email');
            setSent(false);
            setFormError(null);
            codeForm.reset();
          }}
          className="self-start rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
        >
          Use a different email or send a new link
        </button>
      </form>
    );
  }

  const { errors, isSubmitting } = emailForm.formState;
  return (
    <form onSubmit={sendLink} noValidate className="flex flex-col gap-4" aria-label="Passwordless sign-in">
      {formError && <ErrorBanner>{formError}</ErrorBanner>}
      <FormField name="email" label="Email" error={errors.email?.message} hint="We will email you a one-time link. No password needed.">
        {(p) => <Input type="email" autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false} placeholder="you@dreamwoods.in" {...p} {...emailForm.register('email')} />}
      </FormField>
      <Button type="submit" size="lg" loading={isSubmitting} className="mt-1">
        {isSubmitting ? 'Sending…' : 'Email me a sign-in link'}
      </Button>
      <button
        type="button"
        onClick={haveCode}
        className="self-start rounded-md text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
      >
        I already have a code
      </button>
    </form>
  );
}
