'use client';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/shared/form-field';
import { signInAction } from '@/features/authentication/actions';
import { loginSchema, type LoginInput } from '@/lib/validations/schemas';

export function LoginForm({ next }: { next?: string }) {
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
