import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { AppHeader, Badge, Button, Card, EmptyState, Icon, Screen, Text } from '@/components';
import { PrescriptionMenu } from '@/components/PrescriptionActions';
import { useNow } from '@/hooks/useNow';
import { errorMessage } from '@/lib/errors';
import { formatClockTime, formatCountdown, formatRupees } from '@/lib/format';
import { demoPosition } from '@/lib/demoLocation';
import { directionsUrl, parsePoint } from '@/lib/geo';
import { getCurrentCoordinates } from '@/services/location';
import { fetchPrescription } from '@/services/prescriptions';
import { fetchReservation, type ReservationDetails } from '@/services/requests';
import { fixedColors, spacing, useColors, useRoleTheme, useThemedStyles, type RoleTheme } from '@/theme';
import type { PrescriptionItem } from '@/types/models';

function Bill({ reservation, items }: { reservation: ReservationDetails; items: PrescriptionItem[] }) {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const lines = (reservation.quote?.lines ?? []).filter((l) => l.availability !== 'out');
  const nameOf = (itemId: string) => {
    const item = items.find((i) => i.id === itemId);
    return item ? `${item.medicine_name} ${item.strength ?? ''}`.trim() : 'Medicine';
  };

  return (
    <Card>
      <Text variant="label" color={shared.textSecondary}>
        Your bill
      </Text>
      {lines.map((line) => (
        <View key={line.item_id} style={styles.billRow}>
          <View style={styles.flex}>
            <Text variant="bodyStrong">
              {line.availability === 'same_salt' && line.substitute_name ? line.substitute_name : nameOf(line.item_id)}
            </Text>
            {line.availability === 'same_salt' ? (
              <Text variant="caption" color={shared.textSecondary}>
                Same salt as {nameOf(line.item_id)}
              </Text>
            ) : null}
          </View>
          <Text variant="bodyStrong" color={shared.price}>
            {formatRupees(line.price)}
          </Text>
        </View>
      ))}
      <View style={[styles.billRow, styles.totalRow]}>
        <Text variant="heading">Total</Text>
        <Text variant="heading" color={shared.price}>
          {formatRupees(reservation.quote?.total_price)}
        </Text>
      </View>
      <Text variant="caption" color={shared.textSecondary}>
        Pay at the counter.
      </Text>
    </Card>
  );
}

export default function ReservedScreen() {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useRoleTheme();
  const now = useNow(1000);

  const reservation = useQuery({
    queryKey: ['reservation', id],
    queryFn: () => fetchReservation(id),
    enabled: Boolean(id),
  });
  const prescription = useQuery({
    queryKey: ['prescription', id],
    queryFn: () => fetchPrescription(id),
    enabled: Boolean(id),
  });

  const r = reservation.data;
  const items = prescription.data?.prescription_items ?? [];
  const goHome = () => router.replace('/home');
  const menu = <PrescriptionMenu prescriptionId={id} />;

  if (!r) {
    return (
      <Screen header={<AppHeader title="Reservation" onBack={goHome} />} scroll={false}>
        {reservation.isPending ? (
          <ActivityIndicator style={styles.loading} />
        ) : (
          <EmptyState
            icon="alert-circle"
            title="No reservation found"
            message={reservation.isError ? errorMessage(reservation.error) : 'Reserve from the pharmacy replies first.'}
            actionLabel="Open replies"
            onAction={() => router.replace({ pathname: '/replies', params: { id } })}
          />
        )}
      </Screen>
    );
  }

  const remaining = new Date(r.held_until).getTime() - now;
  const expired = r.status === 'expired' || (r.status === 'reserved' && remaining <= 0);
  const point = parsePoint(r.pharmacy?.location);

  // Demo pharmacies are shown near the user, so send Directions to that same spot.
  const openDirections = async () => {
    let destination = point;
    if (r.pharmacy?.is_demo) {
      try {
        destination = demoPosition(r.pharmacy.id, await getCurrentCoordinates());
      } catch {
        destination = point;
      }
    }
    await Linking.openURL(directionsUrl(destination, r.pharmacy?.address ?? ''));
  };

  if (r.status === 'collected') {
    return (
      <Screen
        header={<AppHeader title="Collected" onBack={goHome} right={menu} />}
        footer={
          <Button
            label="Set up my alarms"
            icon="bell"
            onPress={() => router.push({ pathname: '/schedule', params: { id } })}
          />
        }
      >
        <EmptyState
          icon="check-circle"
          title="Medicines collected"
          message={`Picked up from ${r.pharmacy?.name ?? 'the pharmacy'}${r.collected_at ? ` at ${formatClockTime(r.collected_at)}` : ''}. Now set your alarms so you never miss a dose.`}
        />
        <Bill reservation={r} items={items} />
      </Screen>
    );
  }

  if (expired) {
    return (
      <Screen
        header={<AppHeader title="Reservation expired" onBack={goHome} right={menu} />}
        footer={
          <Button
            label="Choose another reply"
            onPress={() => router.replace({ pathname: '/replies', params: { id } })}
          />
        }
      >
        <EmptyState
          icon="clock"
          title="Reservation expired"
          message={`The 4-hour hold at ${r.pharmacy?.name ?? 'the pharmacy'} has ended. You can reserve again from the replies.`}
        />
      </Screen>
    );
  }

  return (
    <Screen
      header={<AppHeader title="Reserved" subtitle={r.pharmacy?.name} onBack={goHome} right={menu} />}
      footer={
        <Button
          label="Directions"
          icon="navigation"
          variant="secondary"
          onPress={() => void openDirections()}
        />
      }
    >
      <Card style={styles.qrCard}>
        <Text variant="label" color={shared.textSecondary}>
          Show this at the counter
        </Text>
        <View style={styles.qr} accessibilityLabel={`Pickup QR code. Code ${r.pickup_code}`}>
          <QRCode
            value={`dawaiyaad:pickup:${r.qr_token}`}
            size={200}
            color={fixedColors.qrDark}
            backgroundColor={fixedColors.qrLight}
          />
        </View>
        <Text variant="display" color={theme.accent} style={styles.code}>
          {r.pickup_code}
        </Text>
        <Badge label="Single-use code" tone="neutral" icon="lock" />
      </Card>

      <Card>
        <View style={styles.billRow}>
          <View style={styles.flex}>
            <Text variant="bodyStrong">Held until {formatClockTime(r.held_until)}</Text>
            <Text variant="caption" color={shared.textSecondary}>
              {formatCountdown(remaining)} left to pick up
            </Text>
          </View>
          <Icon name="clock" size={22} color={theme.accent} />
        </View>
        <View style={styles.divider} />
        <Text variant="bodyStrong">{r.pharmacy?.name}</Text>
        <Text variant="caption" color={shared.textSecondary}>
          {r.pharmacy?.address}
        </Text>
      </Card>

      <Bill reservation={r} items={items} />
    </Screen>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    loading: { marginTop: spacing.xxxl },
    flex: { flex: 1, gap: 2 },
    qrCard: { alignItems: 'center', gap: spacing.md },
    qr: { padding: spacing.md, backgroundColor: fixedColors.qrLight, borderRadius: 12 },
    code: { letterSpacing: 2 },
    billRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
    totalRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: spacing.sm },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing.xs },
  });
