import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppHeader, Badge, Button, Card, Screen, Text, Toggle } from '@/components';
import { AppearanceCard } from '@/components/AppearanceCard';
import { PharmacyLocationCard } from '@/components/PharmacyLocationCard';
import { errorMessage } from '@/lib/errors';
import { setAcceptingRequests } from '@/services/pharmacy';
import { useAuthStore } from '@/stores/authStore';
import { spacing, useColors } from '@/theme';

export default function MyPharmacyScreen() {
  const shared = useColors();
  const pharmacy = useAuthStore((s) => s.pharmacy);
  const setPharmacy = useAuthStore((s) => s.setPharmacy);
  const signOut = useAuthStore((s) => s.signOut);
  const [updating, setUpdating] = useState(false);

  const toggleAccepting = async (value: boolean) => {
    if (!pharmacy) return;
    setPharmacy({ ...pharmacy, accepting_requests: value });
    setUpdating(true);
    try {
      setPharmacy(await setAcceptingRequests(pharmacy.id, value));
    } catch (error) {
      setPharmacy(pharmacy);
      Alert.alert('Could not update', errorMessage(error));
    } finally {
      setUpdating(false);
    }
  };

  return (
    <Screen header={<AppHeader title="My pharmacy" back={false} />} edges={['top']}>
      {pharmacy ? (
        <>
          <Card>
            <View style={styles.titleRow}>
              <Text variant="heading" style={styles.flex}>
                {pharmacy.name}
              </Text>
              <Badge label="Approved" tone="success" icon="check" />
            </View>
            <Text color={shared.textSecondary}>{pharmacy.address}</Text>
            <Text variant="caption" color={shared.textSecondary}>
              Pharmacist in charge: {pharmacy.pharmacist_name}
            </Text>
          </Card>
          <Card>
            <Toggle
              label="Accepting requests"
              description={
                pharmacy.accepting_requests
                  ? 'Patients nearby can send you prescriptions.'
                  : 'Paused. You will not appear in pharmacy search.'
              }
              value={pharmacy.accepting_requests}
              onValueChange={(value) => void toggleAccepting(value)}
              disabled={updating}
            />
          </Card>
          <PharmacyLocationCard pharmacy={pharmacy} />
        </>
      ) : (
        <Card>
          <Text color={shared.textSecondary}>Preview mode: no pharmacy is linked to this session.</Text>
        </Card>
      )}
      <AppearanceCard />
      <Button label="Sign out" variant="danger" icon="log-out" onPress={() => void signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});
