import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { AppHeader, Badge, Button, Card, EmptyState, Icon, Screen, Text } from '@/components';
import { PrescriptionMenu } from '@/components/PrescriptionActions';
import { availableLines, ReplyCard } from '@/components/ReplyCard';
import { useNow } from '@/hooks/useNow';
import { errorMessage } from '@/lib/errors';
import { formatCountdown, formatKm } from '@/lib/format';
import { fetchPrescription } from '@/services/prescriptions';
import { listReplies, reserveQuote, type ReplyRow } from '@/services/requests';
import { useAuthStore } from '@/stores/authStore';
import { spacing, useColors, useRoleTheme, useThemedStyles, type RoleTheme } from '@/theme';

function WaitingCard({ reply, now }: { reply: ReplyRow; now: number }) {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const theme = useRoleTheme();
  const remaining = new Date(reply.expires_at).getTime() - now;
  const expired = remaining <= 0;
  const distance = reply.pharmacy?.is_demo ? null : formatKm(reply.distance_km);

  return (
    <Card>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {reply.pharmacy?.name ?? 'Pharmacy'}
          </Text>
          <Text variant="caption" color={shared.textSecondary}>
            {distance ? `${distance} · ` : ''}
            {expired ? 'No reply in time' : `Checking · ${formatCountdown(remaining)} left`}
          </Text>
          {reply.pharmacy?.is_demo ? <Badge label="Demo · replies automatically" tone="info" /> : null}
        </View>
        {expired ? (
          <Badge label="No reply" tone="neutral" />
        ) : (
          <ActivityIndicator color={theme.accent} accessibilityLabel="Still checking" />
        )}
      </View>
    </Card>
  );
}

function UnreadableCard({ reply }: { reply: ReplyRow }) {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  return (
    <Card style={styles.unreadable}>
      <View style={styles.row}>
        <Text variant="bodyStrong" style={styles.flex} numberOfLines={1}>
          {reply.pharmacy?.name ?? 'Pharmacy'}
        </Text>
        <Badge label="Could not read" tone="danger" />
      </View>
      {reply.quote?.note ? <Text color={shared.textSecondary}>&ldquo;{reply.quote.note}&rdquo;</Text> : null}
    </Card>
  );
}

export default function RepliesScreen() {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const profile = useAuthStore((s) => s.profile);
  const now = useNow(1000);
  const [selection, setSelection] = useState<string | null>(null);
  const [reserving, setReserving] = useState(false);

  const replies = useQuery({
    queryKey: ['replies', id],
    queryFn: () => listReplies(id),
    enabled: Boolean(id),
  });
  const prescription = useQuery({
    queryKey: ['prescription', id],
    queryFn: () => fetchPrescription(id),
    enabled: Boolean(id),
  });

  const rows = useMemo(() => replies.data ?? [], [replies.data]);
  const items = prescription.data?.prescription_items ?? [];
  const answered = rows.filter((r) => r.quote && r.quote.verdict !== 'unreadable');
  const reservable = answered.filter((r) => r.quote && availableLines(r.quote.lines).length > 0);
  // Cheapest reservable reply until the patient picks one.
  const selected =
    reservable.find((r) => r.id === selection) ??
    [...reservable].sort((a, b) => (a.quote?.total_price ?? 0) - (b.quote?.total_price ?? 0))[0];
  const verified = answered.length > 0;
  const waiting = rows.filter((r) => !r.quote);
  const unreadable = rows.filter((r) => r.quote?.verdict === 'unreadable');
  const alreadyReserved = ['reserved', 'collected'].includes(prescription.data?.status ?? '');

  const reserve = async () => {
    if (!selected?.quote || !selected.pharmacy || !profile) return;
    setReserving(true);
    try {
      await reserveQuote({
        quoteId: selected.quote.id,
        patientId: profile.id,
        pharmacyId: selected.pharmacy.id,
        prescriptionId: id,
      });
      void queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
      void queryClient.invalidateQueries({ queryKey: ['prescription', id] });
      router.replace({ pathname: '/reserved', params: { id } });
    } catch (error) {
      Alert.alert('Could not reserve', errorMessage(error));
    } finally {
      setReserving(false);
    }
  };

  const title =
    rows.length === 1 ? 'Sent to 1 pharmacy' : rows.length > 0 ? `Sent to ${rows.length} pharmacies` : 'Pharmacy replies';

  return (
    <Screen
      header={
        <AppHeader
          title={title}
          onBack={() => router.replace('/home')}
          right={<PrescriptionMenu prescriptionId={id} />}
        />
      }
      footer={
        alreadyReserved ? (
          <Button label="View my reservation" onPress={() => router.replace({ pathname: '/reserved', params: { id } })} />
        ) : selected ? (
          <>
            <Button
              label={`Reserve at ${selected.pharmacy?.name ?? 'pharmacy'}`}
              icon="shopping-bag"
              onPress={() => void reserve()}
              loading={reserving}
            />
            <Text variant="caption" color={shared.textSecondary} align="center">
              Held for 4 hours. Pay at the counter.
            </Text>
          </>
        ) : (
          <Button label="Back to home" variant="secondary" onPress={() => router.replace('/home')} />
        )
      }
    >
      {replies.isPending ? (
        <ActivityIndicator style={styles.loading} />
      ) : replies.isError ? (
        <EmptyState
          icon="wifi-off"
          title="Could not load replies"
          message={errorMessage(replies.error)}
          actionLabel="Try again"
          onAction={() => void replies.refetch()}
        />
      ) : (
        <>
          {verified ? (
            <Card style={styles.verifiedBanner}>
              <View style={styles.row}>
                <Icon name="shield" size={22} color={shared.successText} />
                <View style={styles.flex}>
                  <Text variant="bodyStrong" color={shared.successText}>
                    Verified by a licensed pharmacist
                  </Text>
                  <Text variant="caption" color={shared.successText}>
                    Compare the replies below and reserve at one pharmacy.
                  </Text>
                </View>
              </View>
            </Card>
          ) : (
            <Card>
              <Text variant="caption" color={shared.textSecondary}>
                A licensed pharmacist compares your photo with the medicine list. Replies usually
                arrive within 15 minutes, and this screen updates by itself.
              </Text>
            </Card>
          )}

          {answered.map((reply) => (
            <ReplyCard
              key={reply.id}
              reply={reply}
              items={items}
              selected={selected?.id === reply.id}
              onPress={() => setSelection(reply.id)}
            />
          ))}
          {waiting.map((reply) => (
            <WaitingCard key={reply.id} reply={reply} now={now} />
          ))}
          {unreadable.map((reply) => (
            <UnreadableCard key={reply.id} reply={reply} />
          ))}
        </>
      )}
    </Screen>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    loading: { marginTop: spacing.xxxl },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    flex: { flex: 1, gap: spacing.xs },
    verifiedBanner: { backgroundColor: colors.successBg, borderColor: colors.successBg },
    unreadable: { borderColor: colors.dangerBg },
  });
