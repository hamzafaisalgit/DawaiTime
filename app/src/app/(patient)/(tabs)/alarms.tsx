import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader, Badge, Button, Card, EmptyState, Icon, Text, type BadgeTone } from '@/components';
import { TestAlarmButtons } from '@/components/TestAlarmButtons';
import { errorMessage } from '@/lib/errors';
import { formatClockTime } from '@/lib/format';
import { loadActiveSchedules, loadHistory } from '@/services/doses';
import { spacing, useColors, useRoleTheme, useThemedStyles, type RoleTheme } from '@/theme';
import type { DoseStatus } from '@/types/models';

const STATUS: Record<DoseStatus, { label: string; tone: BadgeTone }> = {
  taken: { label: 'Taken', tone: 'success' },
  snoozed: { label: 'Snoozed', tone: 'info' },
  skipped: { label: 'Skipped', tone: 'warning' },
  missed: { label: 'Missed', tone: 'danger' },
};

export default function AlarmsScreen() {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const theme = useRoleTheme();
  const schedules = useQuery({ queryKey: ['doses', 'schedules'], queryFn: loadActiveSchedules });
  const history = useQuery({ queryKey: ['doses', 'history'], queryFn: () => loadHistory(7) });

  const refreshing = schedules.isRefetching || history.isRefetching;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.background }]} edges={['top']}>
      <AppHeader
        title="Alarms"
        back={false}
        right={
          <Button label="Settings" icon="settings" variant="ghost" size="sm" fullWidth={false} onPress={() => router.push('/alarm-setup')} />
        }
      />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void schedules.refetch();
              void history.refetch();
            }}
            colors={[theme.accent]}
          />
        }
      >
        <Text variant="label" color={shared.textSecondary}>
          Active schedules
        </Text>
        {schedules.isPending ? <ActivityIndicator color={theme.accent} /> : null}
        {schedules.isError ? (
          <EmptyState
            icon="wifi-off"
            title="Could not load your alarms"
            message={errorMessage(schedules.error)}
            actionLabel="Try again"
            onAction={() => void schedules.refetch()}
          />
        ) : null}
        {schedules.data?.length === 0 ? (
          <Card>
            <EmptyState
              icon="bell-off"
              title="No reminders running"
              message="Open a prescription and tap Start reminders, or scan a new one."
              actionLabel="Scan prescription"
              onAction={() => router.push('/scan')}
            />
          </Card>
        ) : null}
        {schedules.data?.map((schedule) => {
          const daily = schedule.items.filter((i) => !i.as_needed);
          const times = new Set(daily.flatMap((i) => i.alarms.filter((a) => a.enabled).map((a) => a.time_of_day)));
          return (
            <Card
              key={schedule.prescriptionId}
              onPress={() => router.push({ pathname: '/schedule', params: { id: schedule.prescriptionId } })}
              accessibilityLabel="Open schedule"
            >
              <View style={styles.row}>
                <Icon name="bell" size={20} color={theme.accent} />
                <View style={styles.flex}>
                  <Text variant="bodyStrong">{schedule.doctorName || 'Prescription'}</Text>
                  <Text variant="caption" color={shared.textSecondary}>
                    {daily.length} {daily.length === 1 ? 'medicine' : 'medicines'} · {times.size}{' '}
                    {times.size === 1 ? 'alarm' : 'alarms'} a day
                  </Text>
                </View>
                {schedule.verifiedBy ? (
                  <Badge label="Verified" tone="success" icon="shield" />
                ) : (
                  <Badge label="Unverified" tone="warning" />
                )}
              </View>
            </Card>
          );
        })}

        <TestAlarmButtons />

        <Text variant="label" color={shared.textSecondary}>
          Last 7 days
        </Text>
        {history.isPending ? <ActivityIndicator color={theme.accent} /> : null}
        {history.data?.length === 0 ? (
          <Card>
            <Text color={shared.textSecondary}>Taken, snoozed, skipped and missed doses will show here.</Text>
          </Card>
        ) : null}
        {history.data && history.data.length > 0 ? (
          <Card>
            {history.data.map((row, index) => {
              const status = STATUS[row.status];
              const when = new Date(row.scheduled_at);
              return (
                <View key={row.id} style={[styles.historyRow, index > 0 && styles.divider]}>
                  <View style={styles.flex}>
                    <Text variant="bodyStrong">{row.medicine}</Text>
                    <Text variant="caption" color={shared.textSecondary}>
                      {when.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })} ·{' '}
                      {formatClockTime(row.scheduled_at)}
                      {row.skip_reason ? ` · ${row.skip_reason}` : ''}
                    </Text>
                  </View>
                  <Badge label={status.label} tone={status.tone} />
                </View>
              );
            })}
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    root: { flex: 1 },
    content: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    flex: { flex: 1, gap: 2 },
    historyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  });
