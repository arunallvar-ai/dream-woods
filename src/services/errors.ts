export type ServiceErrorCode = 'validation' | 'not_found' | 'conflict' | 'forbidden' | 'duplicate' | 'in_use' | 'unknown';

export class ServiceError extends Error {
  constructor(
    public readonly code: ServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ServiceError';
  }
}

interface PgLikeError {
  code?: string;
  message: string;
  details?: string | null;
  hint?: string | null;
}

/** Translate a Postgres / PostgREST error into a safe, human-readable ServiceError. */
export function fromPgError(err: PgLikeError, ctx: { duplicate?: string } = {}): ServiceError {
  const code = err.code ?? '';
  const text = `${err.message} ${err.details ?? ''}`;
  switch (code) {
    case '23505':
      return new ServiceError('duplicate', ctx.duplicate ?? 'That record already exists.');
    case '23503':
      if (/still referenced/i.test(text)) {
        return new ServiceError('in_use', 'This record is used by other records and cannot be deleted. Archive it instead.');
      }
      return new ServiceError('validation', 'A linked record could not be found.');
    case '23514':
    case '23502':
    case '22P02':
    case '22003':
    case '22007':
      return new ServiceError('validation', safeMessage(err));
    case '42501':
      return new ServiceError('forbidden', 'You do not have permission to do that.');
    case 'PGRST116':
      return new ServiceError('not_found', 'That record could not be found.');
    case 'P0001':
      return new ServiceError('validation', err.message);
    default:
      return new ServiceError('unknown', 'Something went wrong while talking to the database. Please try again.');
  }
}

function safeMessage(err: PgLikeError): string {
  // Constraint-violation text can name internal columns; only pass through our own trigger messages.
  if (/immutable|cannot be (moved|modified)/i.test(err.message)) return err.message;
  return 'Some of the values are not allowed. Please review the form.';
}

export const CONFLICT_MESSAGE = 'This record was changed by someone else. Reload the page and try again.';

export function isUniqueViolation(err: PgLikeError | null | undefined): boolean {
  return err?.code === '23505';
}
