import { isAuthError } from '@supabase/supabase-js';

import { localizeMessage, translate } from '@/i18n/translate';

function looksOffline(message: string): boolean {
  return /network request failed|failed to fetch|network error|timeout/i.test(message);
}

export function authErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (looksOffline(message)) return translate('errors.offline');

  if (isAuthError(error)) {
    switch (error.code) {
      case 'invalid_credentials':
        return translate('errors.wrongLogin');
      case 'user_already_exists':
      case 'email_exists':
        return translate('errors.accountExists');
      case 'email_not_confirmed':
        return translate('errors.confirmFirst');
      case 'weak_password':
        return translate('errors.weakPassword');
      case 'over_request_rate_limit':
      case 'over_email_send_rate_limit':
        return translate('errors.tooMany');
      case 'email_address_invalid':
        return translate('auth.badEmail');
      default:
        break;
    }
    if (error.status === 0) return translate('errors.offline');
  }
  return message && message.length <= 160 && !TECHNICAL.test(message)
    ? localizeMessage(message)
    : translate('errors.generic');
}

// Database and runtime errors are useless to patients; only short, human messages get through.
const TECHNICAL =
  /violates|permission denied|row-level security|jwt|pgrst|duplicate key|syntax|does not exist|invalid input|null value|foreign key|schema cache|unexpected token|undefined is not|cannot read propert|typeerror|referenceerror|status code|\[object/i;

export function errorMessage(error: unknown, fallback?: string) {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = String((error as { message: unknown }).message).trim();
    if (looksOffline(message)) return translate('errors.offline');
    if (message && message.length <= 160 && !TECHNICAL.test(message)) return localizeMessage(message);
  }
  return fallback ?? translate('errors.generic');
}
