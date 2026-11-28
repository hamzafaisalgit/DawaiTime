import { useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useEffect } from 'react';

import { initialAlarmCheck, useAlarmMaintenance, useAlarmRouting } from '@/hooks/useAlarms';
import { useCareRecipients } from '@/hooks/useCareRecipients';
import { useRealtime } from '@/hooks/useRealtime';
import { translate } from '@/i18n/translate';
import { supabase } from '@/lib/supabase';
import { isSetupDone } from '@/services/alarmPermissions';
import { ensureNotifications, notify } from '@/services/notify';
import { useAuthStore } from '@/stores/authStore';

// Announces pharmacy replies and refreshes reply/reservation screens while the app is open.
function usePatientLiveUpdates(patientId: string | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (patientId) void ensureNotifications();
  }, [patientId]);

  useRealtime(patientId ? `patient-updates:${patientId}` : null, [
    {
      table: 'quotes',
      event: 'INSERT',
      onChange: (payload) => {
        const quote = payload.new as { request_id: string; verdict: string };
        void (async () => {
          const { data } = await supabase
            .from('requests')
            .select('prescription_id, pharmacy:pharmacies(name)')
            .eq('id', quote.request_id)
            .maybeSingle();
          if (!data) return;
          void queryClient.invalidateQueries({ queryKey: ['replies', data.prescription_id] });
          void queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
          const pharmacy = Array.isArray(data.pharmacy) ? data.pharmacy[0] : data.pharmacy;
          const name = pharmacy?.name ?? translate('live.aPharmacy');
          if (quote.verdict === 'unreadable') {
            await notify(translate('live.unreadable', { name }), translate('live.unreadableBody'));
          } else {
            await notify(translate('live.verified', { name }), translate('live.verifiedBody'));
          }
        })();
      },
    },
    {
      table: 'requests',
      event: 'UPDATE',
      onChange: (payload) => {
        const request = payload.new as { prescription_id: string };
        void queryClient.invalidateQueries({ queryKey: ['replies', request.prescription_id] });
      },
    },
    {
      table: 'reservations',
      filter: patientId ? `patient_id=eq.${patientId}` : undefined,
      onChange: (payload) => {
        const reservation = payload.new as { prescription_id?: string };
        if (!reservation.prescription_id) return;
        void queryClient.invalidateQueries({ queryKey: ['reservation', reservation.prescription_id] });
        void queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
      },
    },
  ]);
}

// First patient sign-in on this phone: walk through the alarm permissions once.
function useFirstRunAlarmSetup(patientId: string | undefined) {
  useEffect(() => {
    if (!patientId) return;
    let active = true;
    // Never cover an alarm that launched the app.
    Promise.all([isSetupDone(), initialAlarmCheck()]).then(([done, alarmOpened]) => {
      if (active && !done && !alarmOpened) router.push('/alarm-setup');
    });
    return () => {
      active = false;
    };
  }, [patientId]);
}

// Caregivers with nobody in their list are asked who they care for (after sign-up, or after
// removing the last person). Patients never see this.
function useCareSetupGate() {
  const { isCaregiver, recipients, query } = useCareRecipients();
  const needsSetup = isCaregiver && query.isSuccess && recipients.length === 0;

  useEffect(() => {
    if (!needsSetup) return;
    let active = true;
    initialAlarmCheck().then((alarmOpened) => {
      if (active && !alarmOpened) router.push('/care-setup');
    });
    return () => {
      active = false;
    };
  }, [needsSetup]);
}

export default function PatientLayout() {
  const patientId = useAuthStore((s) => s.profile?.id);
  usePatientLiveUpdates(patientId);
  useAlarmMaintenance(patientId);
  useAlarmRouting(Boolean(patientId));
  useFirstRunAlarmSetup(patientId);
  useCareSetupGate();

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="scan" options={{ animation: 'slide_from_bottom' }} />
    </Stack>
  );
}
