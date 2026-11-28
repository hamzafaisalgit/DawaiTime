import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader, Badge, Button, Card, EmptyState, Icon, Text, type BadgeTone } from '@/components';
import { TestAlarmButtons } from '@/components/TestAlarmButtons';
import { useT, type TranslationKey } from '@/i18n';
import { fromEnglish } from '@/i18n/labels';
import { errorMessage } from '@/lib/errors';
import { formatClockTime } from '@/lib/format';
import { loadActiveSchedules, loadHistory } from '@/services/doses';
import { spacing, useColors, useRoleTheme, useThemedStyles, type RoleTheme } from '@/theme';
import type { DoseStatus } from '@/types/models';

const STATUS: Record<DoseStatus, { label: TranslationKey; tone: BadgeTone }> = {
  taken: { label: 'doseStatus.taken', tone: 'success' },
  snoozed: { label: 'doseStatus.snoozed', tone: 'info' },
  skipped: { label: 'doseStatus.skipped', tone: 'warning' },
  missed: { label: 'doseStatus.missed', tone: 'danger' },
};

export default function AlarmsScreen() {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const theme = useRoleTheme();
  const t = useT();
  const schedules = useQuery({ queryKey: ['doses', 'schedules'], queryFn: loadActiveSchedules });
  const history = useQuery({ queryKey: ['doses', 'history'], queryFn: () => loadHistory(7) });

  const refreshing = schedules.isRefetching || history.isRefetching;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.background }]} edges={['top']}>
      <AppHeader
        title={t('tabs.alarms')}
        back={false}
        right={
          <Button label={t('alarmsTab.settings')} icon="settings" variant="ghost" size="sm" fullWidth={false} onPress={() => router.push('/alarm-setup')} />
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
          {t('alarmsTab.active')}
        </Text>
        {schedules.isPending ? <ActivityIndicator color={theme.accent} /> : null}
        {schedules.isError ? (
          <EmptyState
            icon="wifi-off"
            title={t('alarmsTab.loadFailed')}
            message={errorMessage(schedules.error)}
            actionLabel={t('common.tryAgain')}
            onAction={() => void schedules.refetch()}
          />
        ) : null}
        {schedules.data?.length === 0 ? (
          <Card>
            <EmptyState
              icon="bell-off"
              title={t('alarmsTab.none')}
              message={t('alarmsTab.noneBody')}
              actionLabel={t('common.scanPrescription')}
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
              accessibilityLabel={t('alarmsTab.openSchedule')}
            >
              <View style={styles.row}>
                <Icon name="bell" size={20} color={theme.accent} />
                <View style={styles.flex}>
                  <Text variant="bodyStrong">{schedule.doctorName || t('common.prescription')}</Text>
                  <Text variant="caption" color={shared.textSecondary}>
                    {t(daily.length === 1 ? 'common.medicines.one' : 'common.medicines.other', {
                      count: daily.length,
                    })}{' '}
                    ·{' '}
                    {t(times.size === 1 ? 'alarmsTab.alarmsPerDay.one' : 'alarmsTab.alarmsPerDay.other', {
                      count: times.size,
                    })}
                  </Text>
                </View>
                {schedule.verifiedBy ? (
                  <Badge label={t('common.verified')} tone="success" icon="shield" />
                ) : (
                  <Badge label={t('common.unverified')} tone="warning" />
                )}
              </View>
            </Card>
          );
        })}

        <TestAlarmButtons />

        <Text variant="label" color={shared.textSecondary}>
          {t('alarmsTab.last7')}
        </Text>
        {history.isPending ? <ActivityIndicator color={theme.accent} /> : null}
        {history.data?.length === 0 ? (
          <Card>
            <Text color={shared.textSecondary}>{t('alarmsTab.historyEmpty')}</Text>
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
                    <Text variant="bodyStrong">{fromEnglish(row.medicine, t)}</Text>
                    <Text variant="caption" color={shared.textSecondary}>
                      {when.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })} ·{' '}
                      {formatClockTime(row.scheduled_at)}
                      {row.skip_reason ? ` · ${fromEnglish(row.skip_reason, t)}` : ''}
                    </Text>
                  </View>
                  <Badge label={t(status.label)} tone={status.tone} />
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
