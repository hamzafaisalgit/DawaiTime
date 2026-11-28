import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import {
  AppHeader,
  Badge,
  Button,
  Card,
  EmptyState,
  Screen,
  Text,
  Toggle,
  UrduText,
} from '@/components';
import { PrescriptionMenu } from '@/components/PrescriptionActions';
import { TestAlarmButtons } from '@/components/TestAlarmButtons';
import { useNow } from '@/hooks/useNow';
import { dayPartFor, spokenLines } from '@/i18n/strings';
import { possessiveName } from '@/lib/careText';
import { errorMessage } from '@/lib/errors';
import { missingRequiredPermission } from '@/services/alarmPermissions';
import { ExactAlarmsDisabledError } from '@/services/alarms';
import { coursesFromAlarms, slotsFromAlarms, type CourseSpan } from '@/services/doses';
import { buildSchedule, formatClock, parseClock, type Routine } from '@/services/scheduleParser';
import { fetchSchedulePrescription, setSlotEnabled, startReminders } from '@/services/schedules';
import { showToast } from '@/stores/bannerStore';
import { useAuthStore } from '@/stores/authStore';
import { radii, spacing, useColors, useRoleTheme, useThemedStyles, type RoleTheme } from '@/theme';

const DEFAULT_ROUTINE: Routine = {
  breakfast_time: '08:00:00',
  lunch_time: '13:30:00',
  dinner_time: '20:30:00',
  sleep_time: '23:00:00',
};

interface SlotView {
  key: string;
  timeLabel: string;
  minutes: number;
  enabled: boolean;
  alarmIds: string[];
  doses: { itemId: string; name: string; strength: string | null; amountLabel: string; timingLabel: string; doseNote: string | null }[];
}

function CourseBar({ course, now }: { course: CourseSpan; now: number }) {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const theme = useRoleTheme();
  const total = course.endsAt ? course.endsAt.getTime() - course.firstDose.getTime() : 0;
  const done = total > 0 ? Math.min(1, Math.max(0, (now - course.firstDose.getTime()) / total)) : 0;
  const endLabel = course.endsAt
    ? `Ends ${course.endsAt.toLocaleDateString([], { day: 'numeric', month: 'short' })}`
    : 'Ongoing';

  return (
    <View style={styles.course}>
      <View style={styles.rowBetween}>
        <Text variant="bodyStrong" style={styles.flex} numberOfLines={1}>
          {[course.name, course.strength].filter(Boolean).join(' ')}
        </Text>
        <Text variant="caption" color={shared.textSecondary}>
          {course.days ? `${course.days} days · ` : ''}
          {endLabel}
        </Text>
      </View>
      <View style={styles.track} accessibilityLabel={`${Math.round(done * 100)} percent of the course done`}>
        <View style={[styles.fill, { width: `${Math.round(done * 100)}%`, backgroundColor: theme.accent }]} />
      </View>
    </View>
  );
}

export default function ScheduleScreen() {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useRoleTheme();
  const queryClient = useQueryClient();
  const profile = useAuthStore((s) => s.profile);
  const [switches, setSwitches] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<'start' | null>(null);
  const [startedAt] = useState(() => new Date());
  const now = useNow(60_000);

  const query = useQuery({
    queryKey: ['schedule', id],
    queryFn: () => fetchSchedulePrescription(id),
    enabled: Boolean(id),
  });

  const routine: Routine = profile ?? DEFAULT_ROUTINE;
  const items = useMemo(() => query.data?.items ?? [], [query.data]);
  const started = items.some((i) => i.alarms.length > 0);
  const preview = useMemo(() => buildSchedule(items, routine, startedAt), [items, routine, startedAt]);

  const slots: SlotView[] = started
    ? slotsFromAlarms(items)
    : preview.slots.map((s) => ({
        key: s.key,
        timeLabel: s.timeLabel,
        minutes: s.minutes,
        enabled: switches[s.key] ?? true,
        alarmIds: [],
        doses: s.doses.map((d) => ({ ...d, name: d.name })),
      }));
  const courses: CourseSpan[] = started ? coursesFromAlarms(items) : preview.courses;
  const asNeeded = items.filter((i) => i.as_needed);
  const verifiedBy = query.data?.verifiedBy ?? null;
  const voiceLine = spokenLines[dayPartFor(new Date(now).getHours())];

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['schedule', id] });
    void queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
    void queryClient.invalidateQueries({ queryKey: ['doses'] });
  };

  const toggleSlot = async (slot: SlotView, value: boolean) => {
    if (!started) {
      setSwitches((current) => ({ ...current, [slot.key]: value }));
      return;
    }
    try {
      await setSlotEnabled(slot.alarmIds, value);
      refresh();
    } catch (error) {
      Alert.alert('Could not update the alarm', errorMessage(error));
    }
  };

  const start = async () => {
    if (!profile || !query.data) return;
    if (await missingRequiredPermission()) {
      router.push('/alarm-setup');
      return;
    }
    setBusy('start');
    try {
      await startReminders(query.data.id, profile.id, preview.slots, switches);
      refresh();
      showToast('Reminders are on', 'Your first alarm is set. Keep the phone charged.');
    } catch (error) {
      if (error instanceof ExactAlarmsDisabledError) {
        router.push('/alarm-setup');
        return;
      }
      Alert.alert('Could not start reminders', errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  if (!query.data) {
    return (
      <Screen header={<AppHeader title="Medicine schedule" />} scroll={false}>
        {query.isError ? (
          <EmptyState
            icon="alert-circle"
            title="Could not open this schedule"
            message={errorMessage(query.error)}
            actionLabel="Try again"
            onAction={() => void query.refetch()}
          />
        ) : (
          <ActivityIndicator color={theme.accent} style={styles.loading} />
        )}
      </Screen>
    );
  }

  return (
    <Screen
      header={
        <AppHeader
          title={
            query.data.recipientName
              ? `${possessiveName(query.data.recipientName)} medicines`
              : 'Medicine schedule'
          }
          subtitle={query.data.doctor_name ?? undefined}
          right={<PrescriptionMenu prescriptionId={id} />}
        />
      }
      footer={
        <>
          {!started ? (
            <Button
              label="Start reminders"
              icon="bell"
              onPress={() => void start()}
              loading={busy === 'start'}
              disabled={busy !== null || slots.length === 0}
            />
          ) : null}
          <TestAlarmButtons primary={started} />
        </>
      }
    >
      <Card>
        {verifiedBy ? (
          <Badge label={`Verified by ${verifiedBy}`} tone="success" icon="shield" />
        ) : (
          <Badge label="Unverified · not checked by a pharmacist" tone="warning" icon="alert-circle" />
        )}
        {started ? (
          <Badge label="Reminders on" tone="info" icon="bell" />
        ) : (
          <Text variant="caption" color={shared.textSecondary}>
            Check the times below, then start reminders.
          </Text>
        )}
      </Card>

      <Card>
        <View style={styles.rowBetween}>
          <Text variant="heading">Your routine</Text>
          <Button label="Change meal times" variant="ghost" size="sm" fullWidth={false} onPress={() => router.push('/profile')} />
        </View>
        <Text color={shared.textSecondary}>
          Breakfast {formatClock(parseClock(routine.breakfast_time))} · Lunch {formatClock(parseClock(routine.lunch_time))} · Dinner{' '}
          {formatClock(parseClock(routine.dinner_time))} · Sleep {formatClock(parseClock(routine.sleep_time))}
        </Text>
        {started ? (
          <Text variant="caption" color={shared.textMuted}>
            Alarm times were fixed when reminders started.
          </Text>
        ) : null}
        <View style={styles.voice}>
          <Text variant="label" color={shared.textSecondary}>
            Alarm voice: Urdu
          </Text>
          <UrduText size={16}>{voiceLine.ur}</UrduText>
        </View>
      </Card>

      <Text variant="label" color={shared.textSecondary}>
        Daily alarms
      </Text>
      {slots.length === 0 ? (
        <Card>
          <Text color={shared.textSecondary}>No daily doses to remind you about.</Text>
        </Card>
      ) : null}
      {slots.map((slot) => (
        <Card key={slot.key} style={!slot.enabled ? styles.disabled : undefined}>
          <View style={styles.rowBetween}>
            <Text variant="title" color={slot.enabled ? theme.accent : shared.textMuted}>
              {slot.timeLabel}
            </Text>
            <Toggle
              value={slot.enabled}
              onValueChange={(value) => void toggleSlot(slot, value)}
              accessibilityLabel={`Alarm at ${slot.timeLabel}`}
            />
          </View>
          {slot.doses.map((dose) => (
            <View key={`${slot.key}-${dose.itemId}`} style={styles.dose}>
              <Text variant="bodyStrong">{[dose.name, dose.strength].filter(Boolean).join(' ')}</Text>
              <Text variant="caption" color={shared.textSecondary}>
                {dose.amountLabel} · {dose.timingLabel}
                {dose.doseNote ? ` · ${dose.doseNote}` : ''}
              </Text>
            </View>
          ))}
        </Card>
      ))}

      {asNeeded.length > 0 ? (
        <>
          <Text variant="label" color={shared.textSecondary}>
            Only when needed
          </Text>
          <Card>
            {asNeeded.map((item) => (
              <View key={item.id} style={styles.dose}>
                <Text variant="bodyStrong">{[item.medicine_name, item.strength].filter(Boolean).join(' ')}</Text>
                <Text variant="caption" color={shared.textSecondary}>
                  No alarm. Take only if needed{item.dose_note ? ` · ${item.dose_note}` : ''}.
                </Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {courses.length > 0 ? (
        <>
          <Text variant="label" color={shared.textSecondary}>
            Course length
          </Text>
          <Card>
            {courses.map((course) => (
              <CourseBar key={course.itemId} course={course} now={now} />
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    loading: { marginTop: spacing.xxxl },
    flex: { flex: 1 },
    rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
    voice: { gap: 2, paddingTop: spacing.xs },
    disabled: { opacity: 0.6 },
    dose: { gap: 2, paddingTop: spacing.xs },
    course: { gap: spacing.xs, paddingVertical: spacing.xs },
    track: { height: 8, borderRadius: radii.chip, backgroundColor: colors.border, overflow: 'hidden' },
    fill: { height: '100%', borderRadius: radii.chip },
  });
