import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import {
  AppHeader,
  Badge,
  Button,
  Card,
  Screen,
  StatusTimeline,
  Text,
  type BadgeTone,
  type TimelineStep,
} from '@/components';
import { errorMessage } from '@/lib/errors';
import { useAuthStore } from '@/stores/authStore';
import { spacing, useColors, useThemedStyles, type RoleTheme } from '@/theme';
import type { PharmacyStatus } from '@/types/models';

const SUPPORT_CONTACT = 'support@dawaitime.app';

const STATUS_BADGE: Record<PharmacyStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: 'Under review', tone: 'info' },
  info_requested: { label: 'More information needed', tone: 'warning' },
  rejected: { label: 'Not approved', tone: 'danger' },
  approved: { label: 'Approved', tone: 'success' },
};

function timelineFor(status: PharmacyStatus, submittedAt: string | null): TimelineStep[] {
  const submitted = submittedAt
    ? `Sent ${new Date(submittedAt).toLocaleDateString([], { day: 'numeric', month: 'short' })}`
    : undefined;
  const review: TimelineStep =
    status === 'pending'
      ? { label: 'Admin review', description: 'Usually within one working day', state: 'current' }
      : status === 'info_requested'
        ? { label: 'Admin review', description: 'The admin needs more from you', state: 'current' }
        : status === 'rejected'
          ? { label: 'Admin review', description: 'Application not approved', state: 'blocked' }
          : { label: 'Admin review', state: 'done' };

  return [
    { label: 'Documents submitted', description: submitted, state: 'done' },
    review,
    {
      label: 'Approved',
      description: 'You start receiving prescriptions',
      state: status === 'approved' ? 'done' : 'upcoming',
    },
  ];
}

export default function PharmacyPendingScreen() {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const pharmacy = useAuthStore((s) => s.pharmacy);
  const refreshPharmacy = useAuthStore((s) => s.refreshPharmacy);
  const signOut = useAuthStore((s) => s.signOut);
  const [refreshing, setRefreshing] = useState(false);

  // Realtime keeps the row fresh while open; this covers changes made while the app was closed.
  useFocusEffect(
    useCallback(() => {
      void refreshPharmacy().catch(() => undefined);
    }, [refreshPharmacy]),
  );

  const refresh = async () => {
    setRefreshing(true);
    try {
      await refreshPharmacy();
    } catch (error) {
      Alert.alert('Could not refresh', errorMessage(error));
    } finally {
      setRefreshing(false);
    }
  };

  if (!pharmacy) return null;
  const badge = STATUS_BADGE[pharmacy.status];

  return (
    <Screen
      header={<AppHeader title="Application status" subtitle={pharmacy.name} back={false} />}
      footer={
        <>
          {pharmacy.status === 'info_requested' ? (
            <Button label="Update documents" icon="edit-3" onPress={() => router.push('/register')} />
          ) : null}
          <Button label="Refresh status" variant="secondary" icon="refresh-cw" onPress={refresh} loading={refreshing} />
        </>
      }
    >
      <Card>
        <View style={styles.statusRow}>
          <Text variant="heading">{pharmacy.name}</Text>
          <Badge label={badge.label} tone={badge.tone} />
        </View>
        <Text variant="caption" color={shared.textSecondary}>
          {pharmacy.address}
        </Text>
      </Card>

      <Card>
        <StatusTimeline steps={timelineFor(pharmacy.status, pharmacy.submitted_at)} />
      </Card>

      {pharmacy.status === 'info_requested' || pharmacy.status === 'rejected' ? (
        <Card style={pharmacy.status === 'rejected' ? styles.rejected : styles.infoRequested}>
          <Text
            variant="label"
            color={pharmacy.status === 'rejected' ? shared.danger : shared.warningText}
          >
            Note from the DawaiTime team
          </Text>
          <Text>{pharmacy.admin_note || 'No note was added.'}</Text>
        </Card>
      ) : null}

      {pharmacy.status === 'pending' ? (
        <Text color={shared.textSecondary}>
          We are checking your license, registration and CNIC. This screen updates by itself when
          a decision is made.
        </Text>
      ) : null}

      {pharmacy.status === 'info_requested' ? (
        <Text color={shared.textSecondary}>
          Update the details or documents mentioned above, then resubmit from the registration
          screen.
        </Text>
      ) : null}

      {pharmacy.status === 'rejected' ? (
        <Text color={shared.textSecondary}>
          If you think this is a mistake, contact the DawaiTime team at {SUPPORT_CONTACT} with
          your shop name and NTN number.
        </Text>
      ) : null}

      <Button label="Sign out" variant="ghost" onPress={() => void signOut()} />
    </Screen>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    statusRow: { gap: spacing.sm },
    infoRequested: { backgroundColor: colors.warningBg, borderColor: colors.warningBg },
    rejected: { backgroundColor: colors.dangerBg, borderColor: colors.dangerBg },
  });
