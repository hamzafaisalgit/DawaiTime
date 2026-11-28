import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { errorMessage } from '@/lib/errors';
import { addressFor, getCurrentCoordinates, type Coordinates } from '@/services/location';
import { updateLocation } from '@/services/pharmacy';
import { useAuthStore } from '@/stores/authStore';
import { showToast } from '@/stores/bannerStore';
import { spacing, useColors } from '@/theme';
import type { Pharmacy } from '@/types/models';

import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Text } from './Text';
import { TextField } from './TextField';

export function PharmacyLocationCard({ pharmacy }: { pharmacy: Pharmacy }) {
  const colors = useColors();
  const setPharmacy = useAuthStore((s) => s.setPharmacy);
  const [address, setAddress] = useState(pharmacy.address);
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);

  const pinned = coords !== null || Boolean(pharmacy.location);
  const dirty = coords !== null || address.trim() !== pharmacy.address;

  const locate = async () => {
    setLocating(true);
    try {
      const current = await getCurrentCoordinates();
      setCoords(current);
      const found = await addressFor(current);
      if (found) setAddress(found);
    } catch (e) {
      Alert.alert('Location unavailable', errorMessage(e));
    } finally {
      setLocating(false);
    }
  };

  const save = async () => {
    if (!address.trim()) {
      setError('Enter the shop address.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      setPharmacy(await updateLocation(pharmacy.id, address, coords));
      setCoords(null);
      showToast('Location saved', 'Nearby patients will see your shop here.');
    } catch (e) {
      Alert.alert('Could not save the location', errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <View style={styles.titleRow}>
        <Text variant="heading" style={styles.flex}>
          Shop location
        </Text>
        <Badge
          label={coords ? 'Found, save to keep' : pinned ? 'Pinned' : 'Not pinned'}
          tone={pinned ? 'success' : 'warning'}
          icon={pinned ? 'map-pin' : 'alert-triangle'}
        />
      </View>
      <Text variant="caption" color={colors.textSecondary}>
        {pinned
          ? 'Patients nearby find you from this pin. Stand inside your shop to update it.'
          : "Pin your shop's location so nearby patients can find you."}
      </Text>
      <TextField
        label="Address"
        value={address}
        onChangeText={setAddress}
        error={error}
        multiline
        placeholder="Shop number, street, area, city"
      />
      <Button
        label="Use my current location"
        icon="map-pin"
        variant="secondary"
        onPress={() => void locate()}
        loading={locating}
        disabled={saving}
      />
      <Button
        label="Save location"
        onPress={() => void save()}
        loading={saving}
        disabled={!dirty || locating}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});
