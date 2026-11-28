import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, View } from 'react-native';

import { AppHeader, Button, Card, EmptyState, Icon, Screen, Text, TextField } from '@/components';
import { PhotoViewer } from '@/components/PhotoViewer';
import {
  correctionsFor,
  fieldsOf,
  VerifyLineCard,
  type LineState,
} from '@/components/VerifyLineCard';
import { useNow } from '@/hooks/useNow';
import { errorMessage } from '@/lib/errors';
import { FunctionCallError } from '@/lib/functions';
import { formatCountdown, formatKm, formatRupees } from '@/lib/format';
import { computeTotal } from '@/services/prescriptions';
import {
  fetchVerifyData,
  patientLabel,
  priceKey,
  submitReply,
  type VerifyData,
} from '@/services/pharmacyInbox';
import { showToast } from '@/stores/bannerStore';
import { spacing, useColors, useRoleTheme, useThemedStyles, type RoleTheme } from '@/theme';
import type { QuoteVerdict } from '@/types/models';

function initialLines(data: VerifyData): Record<string, LineState> {
  const lines: Record<string, LineState> = {};
  for (const item of data.items) {
    const unit =
      data.unitPrices[priceKey(item.medicine_name, item.strength)] ??
      data.unitPrices[priceKey(item.medicine_name, '')];
    const qty = item.total_qty ?? computeTotal(item);
    lines[item.id] = {
      confirmed: false,
      editing: false,
      edits: fieldsOf(item),
      availability: 'in_stock',
      substitute: '',
      price: unit !== undefined && qty ? String(Math.round(unit * qty)) : '',
    };
  }
  return lines;
}

function parsePrice(value: string): number | null {
  if (!value.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export default function VerifyScreen() {
  const styles = useThemedStyles(makeStyles);
  const { requestId } = useLocalSearchParams<{ requestId: string }>();
  const query = useQuery({
    queryKey: ['verify', requestId],
    queryFn: () => fetchVerifyData(requestId),
    enabled: Boolean(requestId),
  });

  if (!query.data) {
    return (
      <Screen header={<AppHeader title="Verify prescription" />} scroll={false}>
        {query.isError ? (
          <EmptyState
            icon="alert-circle"
            title="Could not open this request"
            message={errorMessage(query.error)}
            actionLabel="Try again"
            onAction={() => void query.refetch()}
          />
        ) : (
          <ActivityIndicator style={styles.loading} />
        )}
      </Screen>
    );
  }
  return <VerifyForm data={query.data} />;
}

function VerifyForm({ data }: { data: VerifyData }) {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const theme = useRoleTheme();
  const queryClient = useQueryClient();
  const now = useNow(1000);
  const [lines, setLines] = useState(() => initialLines(data));
  const [note, setNote] = useState('');
  const [sending, setSending] = useState<QuoteVerdict | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const label = useQuery({
    queryKey: ['patient-label', data.requestId],
    queryFn: () => patientLabel(data.requestId),
    staleTime: Infinity,
  });

  const remaining = new Date(data.expires_at).getTime() - now;
  const expired = remaining <= 0 || data.status !== 'sent';
  const items = data.items;
  const states = items.map((item) => lines[item.id]);
  const checked = states.filter((s) => s.confirmed).length;
  const available = states.filter((s) => s.availability !== 'out');
  const total = available.reduce((sum, s) => sum + (parsePrice(s.price) ?? 0), 0);
  const pricesOk = available.every((s) => parsePrice(s.price) !== null);
  const canVerify = items.length > 0 && checked === items.length && pricesOk && !expired;

  const update = (itemId: string, patch: Partial<LineState>) =>
    setLines((current) => ({ ...current, [itemId]: { ...current[itemId], ...patch } }));

  const send = async (verdict: QuoteVerdict) => {
    setSending(verdict);
    try {
      await submitReply({
        request_id: data.requestId,
        verdict,
        note: note.trim() || undefined,
        lines:
          verdict === 'unreadable'
            ? []
            : items.map((item) => {
                const s = lines[item.id];
                return {
                  item_id: item.id,
                  availability: s.availability,
                  price: s.availability === 'out' ? null : parsePrice(s.price),
                  substitute_name: s.availability === 'same_salt' ? s.substitute.trim() || null : null,
                  corrections: correctionsFor(item, s.edits),
                };
              }),
      });
      void queryClient.invalidateQueries({ queryKey: ['inbox'] });
      showToast(
        verdict === 'unreadable' ? 'Marked as unreadable' : 'Reply sent',
        `${label.data ?? 'The patient'} can see it now.`,
      );
      router.back();
    } catch (error) {
      if (error instanceof FunctionCallError && error.code === 'cancelled') {
        void queryClient.invalidateQueries({ queryKey: ['inbox'] });
        void queryClient.invalidateQueries({ queryKey: ['cancellations'] });
        Alert.alert(
          'The patient cancelled this prescription',
          'They deleted it, so there is nothing to reply to.',
          [{ text: 'Back to requests', onPress: () => router.replace('/requests') }],
          { cancelable: false },
        );
        return;
      }
      Alert.alert('Could not send the reply', errorMessage(error));
    } finally {
      setSending(null);
    }
  };

  const markUnreadable = () => {
    if (!note.trim()) {
      Alert.alert(
        'Add a note first',
        'Tell the patient what is unclear, for example "Second medicine name is not readable".',
      );
      return;
    }
    Alert.alert('Mark as unreadable?', 'The patient will see your note and can send it again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Mark unreadable', style: 'destructive', onPress: () => void send('unreadable') },
    ]);
  };

  return (
    <Screen
      header={
        <AppHeader
          title={label.data ?? 'Verify prescription'}
          subtitle={formatKm(data.distance_km) ? `${formatKm(data.distance_km)} away` : undefined}
          right={
            <View style={styles.countdown}>
              <Icon name="clock" size={14} color={remaining < 180_000 ? shared.danger : theme.accent} />
              <Text variant="label" color={remaining < 180_000 ? shared.danger : theme.accent}>
                {expired ? 'Expired' : formatCountdown(remaining)}
              </Text>
            </View>
          }
        />
      }
      footer={
        <>
          <View style={styles.summary}>
            <Text variant="caption" color={shared.textSecondary}>
              {checked} of {items.length} lines checked · {available.length} available
            </Text>
            <Text variant="heading" color={shared.price}>
              {formatRupees(total)}
            </Text>
          </View>
          <TextField
            label="Note to the patient (optional)"
            value={note}
            onChangeText={setNote}
            placeholder="e.g. Same salt given for Risek"
          />
          <View style={styles.actions}>
            <Button
              label="Unreadable"
              variant="danger"
              fullWidth={false}
              style={styles.unreadable}
              onPress={markUnreadable}
              loading={sending === 'unreadable'}
              disabled={sending !== null || expired}
            />
            <Button
              label="Verify & send reply"
              icon="check"
              fullWidth={false}
              style={styles.flex}
              onPress={() => void send('verified')}
              loading={sending === 'verified'}
              disabled={!canVerify || sending !== null}
            />
          </View>
        </>
      }
    >
      <Card>
        <Pressable
          onPress={() => setViewerOpen(true)}
          disabled={!data.photoUrl}
          accessibilityRole="imagebutton"
          accessibilityLabel="Open prescription photo full screen"
        >
          {data.photoUrl ? (
            <Image source={{ uri: data.photoUrl }} style={styles.photo} resizeMode="cover" />
          ) : (
            <View style={[styles.photo, styles.noPhoto]}>
              <Text color={shared.textMuted}>No photo</Text>
            </View>
          )}
        </Pressable>
        <Text variant="caption" color={shared.textSecondary}>
          Tap the photo to zoom. Compare each line below with the handwriting.
          {data.doctorName ? ` Doctor: ${data.doctorName}.` : ''}
        </Text>
      </Card>

      {expired ? (
        <Card style={styles.expired}>
          <Text variant="bodyStrong" color={shared.danger}>
            The time to reply has passed.
          </Text>
        </Card>
      ) : null}

      {items.map((item, index) => (
        <VerifyLineCard
          key={item.id}
          item={item}
          index={index}
          state={lines[item.id]}
          onChange={(patch) => update(item.id, patch)}
        />
      ))}

      <PhotoViewer uri={data.photoUrl} visible={viewerOpen} onClose={() => setViewerOpen(false)} />
    </Screen>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    loading: { marginTop: spacing.xxxl },
    flex: { flex: 1 },
    countdown: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: spacing.sm },
    photo: { width: '100%', height: 220, borderRadius: 12, backgroundColor: colors.border },
    noPhoto: { alignItems: 'center', justifyContent: 'center' },
    expired: { backgroundColor: colors.dangerBg, borderColor: colors.dangerBg },
    summary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    actions: { flexDirection: 'row', gap: spacing.sm },
    unreadable: { paddingHorizontal: spacing.lg },
  });
