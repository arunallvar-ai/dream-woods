import { redirect } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { Wordmark } from '@/components/layout/logo';
import { Button } from '@/components/ui/button';
import { signOutAction } from '@/features/authentication/actions';
import { resolveContext } from '@/lib/auth/context';

export const metadata = { title: 'No workspace access' };

export default async function NoAccessPage() {
  const r = await resolveContext();
  if (r.status === 'anonymous') redirect('/login');
  if (r.status === 'ok') redirect('/dashboard');
  return (
    <main className="grid min-h-dvh place-items-center px-5">
      <div className="surface-card w-full max-w-md p-8 text-center">
        <Wordmark className="mb-6 justify-center" />
        <h1 className="text-xl font-extrabold">No workspace access yet</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {r.email} is signed in but has not been added to the Dream Woods workspace. Ask an administrator to add your account, then sign in again.
        </p>
        <form action={signOutAction} className="mt-6">
          <Button type="submit" variant="outline">
            <LogOut /> Sign out
          </Button>
        </form>
      </div>
    </main>
  );
}
