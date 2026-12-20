/** Only same-origin absolute paths are accepted as post-login destinations — never an open redirect. */
export function safeNext(next: unknown): string {
  if (typeof next === 'string' && /^\/(?!\/)[\w\-./?=&%]*$/.test(next) && !next.startsWith('/login') && !next.startsWith('/auth')) return next;
  return '/dashboard';
}
