import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, Chip, EmptyState, Icon, PrescriptionCard, Text } from '@/components';
import { JudgeGuide } from '@/components/JudgeGuide';
import { useCareRecipients } from '@/hooks/useCareRecipients';
import { useDoses } from '@/hooks/useDoses';
import { useNow } from '@/hooks/useNow';
import { usePrescriptionList } from '@/hooks/usePrescriptionList';
import { errorMessage } from '@/lib/errors';
import { joinNames } from '@/lib/careText';
import { formatClockTime } from '@/lib/format';
import { routeForStatus } from '@/services/prescriptions';
import { useAuthStore } from '@/stores/authStore';
import { radii, spacing, useColors, useRoleTheme, useThemedStyles, type RoleTheme } from '@/theme';

function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

interface PersonDose {
  dose: { recipientId: string | null; recipientName: string | null };
}

// Caregivers see today's doses per person ("Abu · 2 doses"), in order of each person's first dose.
function groupByPerson<T extends PersonDose>(rows: T[]) {
  const groups = new Map<string, { key: string; name: string; doses: T[] }>();
  for (const row of rows) {
    const key = row.dose.recipientId ?? 'none';
    const group = groups.get(key) ?? { key, name: row.dose.recipientName ?? 'Not assigned', doses: [] };
    group.doses.push(row);
    groups.set(key, group);
  }
  return [...groups.values()];
}

function untilLabel(ms: number): string {
  if (ms <= 60_000) return 'now';
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `in ${hours} h ${rest} min` : `in ${hours} h`;
}

export default function PatientHomeScreen() {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const theme = useRoleTheme();
  const profile = useAuthStore((s) => s.profile);
  const now = useNow(30_000);
  const { list, photos } = usePrescriptionList(1);
  const { schedules, logs, today, upcoming, statusOf, toggleTaken } = useDoses(now);
  const [toggling, setToggling] = useState<string | null>(null);
  const { isCaregiver, recipients } = useCareRecipients();
  const [person, setPerson] = useState<string | null>(null);

  const latest = list.data?.[0];
  const firstName = profile?.full_name.split(' ')[0];
  const hasSchedules = (schedules.data?.length ?? 0) > 0;

  const todayDoses = today.flatMap((g) => g.doses.map((d) => ({ at: g.at, dose: d })));
  const shownDoses =
    isCaregiver && person ? todayDoses.filter(({ dose }) => dose.recipientId === person) : todayDoses;
  const takenCount = shownDoses.filter(({ at, dose }) => statusOf(dose.alarmId, at) === 'taken').length;
  const next = upcoming.find(
    (g) =>
      g.at.getTime() >= now - 30 * 60_000 &&
      g.doses.some((d) => !['taken', 'skipped'].includes(statusOf(d.alarmId, g.at) ?? '')),
  );

  const nextFor = isCaregiver && next
    ? joinNames([...new Set(next.doses.flatMap((d) => (d.recipientName ? [d.recipientName] : [])))])
    : '';

  const refreshing = list.isRefetching || schedules.isRefetching || logs.isRefetching;
  const refresh = () => {
    void list.refetch();
    void schedules.refetch();
    void logs.refetch();
  };

  const tick = async (alarmId: string, at: Date) => {
    const key = `${alarmId}|${at.getTime()}`;
    setToggling(key);
    try {
      await toggleTaken(alarmId, at);
    } catch (error) {
      Alert.alert('Could not update', errorMessage(error));
    } finally {
      setToggling(null);
    }
  };

  const renderDose = ({ at, dose }: (typeof todayDoses)[number]) => {
    const status = statusOf(dose.alarmId, at);
    const taken = status === 'taken';
    const key = `${dose.alarmId}|${at.getTime()}`;
    return (
      <View key={key} style={styles.doseRow}>
        <Text variant="label" color={shared.textSecondary} style={styles.time}>
          {formatClockTime(at.toISOString())}
        </Text>
        <View style={styles.flex}>
          <Text variant="bodyStrong" color={taken ? shared.textMuted : shared.text}>
            {[dose.name, dose.strength].filter(Boolean).join(' ')}
          </Text>
          <Text variant="caption" color={shared.textSecondary}>
            {dose.amountLabel} · {dose.timingLabel}
            {status && !taken ? ` · ${status}` : ''}
          </Text>
        </View>
        <Pressable
          onPress={() => void tick(dose.alarmId, at)}
          disabled={toggling === key}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: taken }}
          accessibilityLabel={`${dose.name} at ${formatClockTime(at.toISOString())}, ${taken ? 'taken' : 'not taken'}`}
          style={[
            styles.tick,
            taken ? { backgroundColor: theme.accent, borderColor: theme.accent } : { borderColor: shared.border },
          ]}
        >
          {toggling === key ? (
            <ActivityIndicator size="small" color={taken ? shared.onAccent : theme.accent} />
          ) : (
            <Icon name="check" size={20} color={taken ? shared.onAccent : shared.border} />
          )}
        </Pressable>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.background }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[theme.accent]} />}
      >
        <Text variant="title">
          {greeting(new Date(now).getHours())}
          {firstName ? `, ${firstName}` : ''}
        </Text>

        <JudgeGuide />

        {schedules.isPending ? <ActivityIndicator color={theme.accent} /> : null}

        {next ? (
          <View style={[styles.nextCard, { backgroundColor: theme.accent }]}>
            <Text variant="label" color={shared.onAccent} style={styles.soft}>
              Next dose · {untilLabel(next.at.getTime() - now)}
            </Text>
            <Text variant="display" color={shared.onAccent}>
              {formatClockTime(next.at.toISOString())}
            </Text>
            {nextFor ? (
              <Text variant="bodyStrong" color={shared.onAccent}>
                For {nextFor}
              </Text>
            ) : null}
            {next.doses.map((d) => (
              <Text key={d.alarmId} variant="bodyStrong" color={shared.onAccent}>
                {[d.name, d.strength].filter(Boolean).join(' ')} · {d.amountLabel}
              </Text>
            ))}
          </View>
        ) : null}

        {isCaregiver && hasSchedules && recipients.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Chip label="Everyone" selected={person === null} onPress={() => setPerson(null)} />
            {recipients.map((r) => (
              <Chip key={r.id} label={r.name} selected={person === r.id} onPress={() => setPerson(r.id)} />
            ))}
          </ScrollView>
        ) : null}

        {hasSchedules ? (
          <Card>
            <View style={styles.rowBetween}>
              <Text variant="heading">Today</Text>
              <Text variant="bodyStrong" color={theme.accent}>
                {takenCount} of {shownDoses.length} taken
              </Text>
            </View>
            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  {
                    backgroundColor: theme.accent,
                    width: `${shownDoses.length ? Math.round((takenCount / shownDoses.length) * 100) : 0}%`,
                  },
                ]}
              />
            </View>
            {shownDoses.length === 0 ? (
              <Text color={shared.textSecondary}>No doses due today.</Text>
            ) : null}
            {isCaregiver
              ? groupByPerson(shownDoses).map((group) => (
                  <View key={group.key} style={styles.personGroup}>
                    <Text variant="label" color={theme.accent}>
                      {group.name} · {group.doses.length} {group.doses.length === 1 ? 'dose' : 'doses'}
                    </Text>
                    {group.doses.map(renderDose)}
                  </View>
                ))
              : shownDoses.map(renderDose)}
          </Card>
        ) : !schedules.isPending ? (
          <Card>
            <Text variant="heading">No reminders yet</Text>
            <Text color={shared.textSecondary}>
              Scan a prescription, then start reminders. Your doses for the day will show here.
            </Text>
            <Button label="Scan prescription" icon="camera" onPress={() => router.push('/scan')} />
          </Card>
        ) : null}

        <Text variant="label" color={shared.textSecondary}>
          Latest prescription
        </Text>
        {list.isPending ? (
          <ActivityIndicator color={theme.accent} />
        ) : latest ? (
          <PrescriptionCard
            prescription={latest}
            photoUrl={latest.image_path ? photos[latest.image_path] : undefined}
            onPress={() => router.push(routeForStatus(latest.status, latest.id))}
            showPerson={isCaregiver}
          />
        ) : (
          <Card>
            <EmptyState
              icon="camera"
              title="Scan your first prescription"
              message="We read it, a pharmacist checks it, and you get Urdu reminders for every dose."
              actionLabel="Scan prescription"
              onAction={() => router.push('/scan')}
            />
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    root: { flex: 1 },
    content: { padding: spacing.lg, gap: spacing.md },
    flex: { flex: 1, gap: 2 },
    rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    nextCard: { borderRadius: radii.card, padding: spacing.xl, gap: spacing.xs },
    soft: { opacity: 0.85 },
    track: { height: 8, borderRadius: radii.chip, backgroundColor: colors.border, overflow: 'hidden' },
    fill: { height: '100%', borderRadius: radii.chip },
    doseRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
    time: { width: 68 },
    personGroup: { gap: spacing.xs, paddingTop: spacing.xs },
    chips: { gap: spacing.sm },
    tick: {
      width: 44,
      height: 44,
      borderRadius: 22,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
