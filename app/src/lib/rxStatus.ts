import type { BadgeTone } from '@/components/Badge';
import type { Translate } from '@/i18n/translate';
import type { RxStatus } from '@/types/models';

export function rxStatusBadge(
  status: RxStatus,
  verified: boolean,
  t: Translate,
): { label: string; tone: BadgeTone } {
  switch (status) {
    case 'scanned':
      return { label: t('status.scanned'), tone: 'warning' };
    case 'sent':
      return { label: t('status.sent'), tone: 'info' };
    case 'verified':
      return { label: t('status.verified'), tone: 'success' };
    case 'corrected':
      return { label: t('status.corrected'), tone: 'success' };
    case 'unreadable':
      return { label: t('status.unreadable'), tone: 'danger' };
    case 'reserved':
      return { label: t('status.reserved'), tone: 'info' };
    case 'collected':
      return { label: t('status.collected'), tone: 'success' };
    case 'active':
      return verified
        ? { label: t('status.verifiedSchedule'), tone: 'success' }
        : { label: t('status.unverifiedSchedule'), tone: 'warning' };
  }
}
