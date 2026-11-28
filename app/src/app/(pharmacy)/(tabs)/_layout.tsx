import { useQueryClient } from '@tanstack/react-query';
import { Tabs } from 'expo-router';
import { useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tabIcon, tabScreenOptions } from '@/components/tabOptions';
import { useRealtime } from '@/hooks/useRealtime';
import { ensureNotifications, notify } from '@/services/notify';
import { patientLabel } from '@/services/pharmacyInbox';
import { useAuthStore } from '@/stores/authStore';
import { useRoleTheme } from '@/theme';

// Keeps the inbox fresh and announces new requests while any pharmacy tab is open.
function usePharmacyLiveUpdates(pharmacyId: string | undefined) {
  const queryClient = useQueryClient();
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['inbox', pharmacyId] });
    void queryClient.invalidateQueries({ queryKey: ['cancellations', pharmacyId] });
  };

  useEffect(() => {
    if (pharmacyId) void ensureNotifications();
  }, [pharmacyId]);

  useRealtime(pharmacyId ? `pharmacy-inbox:${pharmacyId}` : null, [
    {
      table: 'requests',
      filter: pharmacyId ? `pharmacy_id=eq.${pharmacyId}` : undefined,
      onChange: (payload) => {
        refresh();
        if (payload.eventType !== 'INSERT') return;
        const requestId = (payload.new as { id: string }).id;
        patientLabel(requestId)
          .catch(() => 'a patient')
          .then((label) =>
            notify(`New prescription from ${label}`, 'Open DawaiYaad to verify it and reply.'),
          );
      },
    },
    { table: 'quotes', onChange: refresh },
    {
      table: 'reservations',
      filter: pharmacyId ? `pharmacy_id=eq.${pharmacyId}` : undefined,
      onChange: (payload) => {
        refresh();
        if (payload.eventType === 'INSERT') {
          const code = (payload.new as { pickup_code?: string }).pickup_code;
          void notify('New reservation', code ? `Pickup code ${code}` : undefined);
        }
      },
    },
    {
      table: 'reservation_cancellations',
      event: 'INSERT',
      filter: pharmacyId ? `pharmacy_id=eq.${pharmacyId}` : undefined,
      onChange: (payload) => {
        refresh();
        const code = (payload.new as { pickup_code?: string }).pickup_code;
        void notify('Reservation cancelled', code ? `The patient cancelled ${code}.` : undefined);
      },
    },
  ]);
}

export default function PharmacyTabsLayout() {
  const theme = useRoleTheme();
  const insets = useSafeAreaInsets();
  const pharmacyId = useAuthStore((s) => s.pharmacy?.id);
  usePharmacyLiveUpdates(pharmacyId);

  return (
    <Tabs screenOptions={tabScreenOptions(theme, insets.bottom)}>
      <Tabs.Screen name="requests" options={{ title: 'Requests', tabBarIcon: tabIcon('inbox') }} />
      <Tabs.Screen name="pickup" options={{ title: 'Pickup scan', tabBarIcon: tabIcon('maximize') }} />
      <Tabs.Screen
        name="my-pharmacy"
        options={{ title: 'My pharmacy', tabBarIcon: tabIcon('briefcase') }}
      />
    </Tabs>
  );
}
