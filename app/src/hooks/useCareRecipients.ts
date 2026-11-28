import { useQuery } from '@tanstack/react-query';

import { listCareRecipients } from '@/services/careRecipients';
import { useAuthStore } from '@/stores/authStore';

export const CARE_RECIPIENTS_KEY = ['care-recipients'] as const;

// Patients get an empty list and no request, so their screens stay exactly as before.
export function useCareRecipients() {
  const isCaregiver = useAuthStore((s) => s.profile?.role === 'caregiver');
  const query = useQuery({
    queryKey: CARE_RECIPIENTS_KEY,
    queryFn: listCareRecipients,
    enabled: isCaregiver,
    staleTime: 5 * 60_000,
  });
  return { isCaregiver, recipients: query.data ?? [], query };
}
