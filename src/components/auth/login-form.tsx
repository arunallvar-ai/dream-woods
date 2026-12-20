'use client';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/shared/form-field';
import { EmailLinkForm } from '@/components/auth/email-link-form';
import { signInAction } from '@/features/authentication/actions';
import { loginSchema, type LoginInput } from '@/lib/validations/schemas';

function PasswordForm({ next }: { next?: string }) {
  const [formError, setFormError] = React.useState<string | null>(null);
  const form = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' }, mode: 'onTouched' });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async () => {
    setFormError(null);
    // signInAction redirects on success; it only returns when sign-in failed.
    const res = await signInAction(form.getValues(), next);
    if (res && !res.ok) {
      setFormError(res.error);
      for (const [k, msg] of Object.entries(res.fieldErrors ?? {})) form.setError(k as keyof LoginInput, { message: msg });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4" aria-label="Sign in">
      {formError && (
        <div role="alert" className="flex animate-fade-up items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-3 text-sm font-medium text-danger">
          <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
          {formError}
        </div>
      )}
      <FormField name="email" label="Email" error={errors.email?.message}>
        {(p) => <Input type="email" autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false} placeholder="you@dreamwoods.in" {...p} {...form.register('email')} />}
      </FormField>
      <FormField name="password" label="Password" error={errors.password?.message}>
        {(p) => <Input type="password" autoComplete="current-password" placeholder="••••••••" {...p} {...form.register('password')} />}
      </FormField>
      <Button type="submit" size="lg" loading={isSubmitting} className="mt-1">
        {isSubmitting ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}

/** Email link / code is the default way in; the password form stays available as a fallback. */
export function LoginForm({ next, linkError }: { next?: string; linkError?: boolean }) {
  const [mode, setMode] = React.useState<'link' | 'password'>('link');
  return (
    <div className="flex flex-col gap-5">
      {linkError && (
        <div role="alert" className="flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-3 text-sm font-medium text-danger">
          <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
          That sign-in link is invalid or has expired. Request a new one below.
        </div>
      )}
      {mode === 'link' ? <EmailLinkForm next={next} /> : <PasswordForm next={next} />}
      <button
        type="button"
        onClick={() => setMode(mode === 'link' ? 'password' : 'link')}
        className="self-start rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
      >
        {mode === 'link' ? 'Use a password instead' : 'Email me a sign-in link instead'}
      </button>
    </div>
  );
}
