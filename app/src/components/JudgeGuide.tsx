import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { routeForStatus } from '@/services/prescriptions';
import { dismissGuide, GUIDE_KEY, loadGuideProgress, type GuideProgress } from '@/services/judgeGuide';
import { useAuthStore } from '@/stores/authStore';
import { radii, sizes, spacing, useRoleTheme } from '@/theme';

import { Card } from './Card';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { Text } from './Text';

interface GuideStep {
  label: string;
  hint: string;
  done: boolean;
  open: () => void;
}

function stepsFor(p: GuideProgress): GuideStep[] {
  const latest = p.prescriptions[0];
  const find = (...statuses: string[]) => p.prescriptions.find((rx) => statuses.includes(rx.status));
  const scanned = find('scanned');
  const waiting = find('sent', 'verified', 'corrected', 'unreadable');
  const forAlarms = find('collected', 'reserved') ?? latest;

  return [
    {
      label: 'Scan a prescription',
      hint: 'Or tap "Load sample prescription" if it can\'t be read',
      done: p.prescriptions.length > 0,
      open: () => router.push('/scan'),
    },
    {
      label: 'Send to a demo pharmacy',
      hint: 'Demo pharmacies reply in about 15 seconds',
      done: p.sent,
      open: () =>
        scanned ? router.push({ pathname: '/review', params: { id: scanned.id } }) : router.push('/scan'),
    },
    {
      label: 'Reserve',
      hint: 'Pick a reply and get a pickup code',
      done: p.reserved,
      open: () =>
        waiting
          ? router.push({ pathname: '/replies', params: { id: waiting.id } })
          : latest
            ? router.push(routeForStatus(latest.status, latest.id))
            : router.push('/scan'),
    },
    {
      label: 'Set up alarms',
      hint: 'Start reminders from the schedule',
      done: p.alarms,
      open: () =>
        forAlarms
          ? router.push({ pathname: '/schedule', params: { id: forAlarms.id } })
          : router.push('/scan'),
    },
    {
      label: 'Test alarm in 1 minute',
      hint: 'Then lock your phone and wait',
      done: p.testAlarm,
      open: () => router.push('/alarms'),
    },
  ];
}

export function JudgeGuide() {
  const theme = useRoleTheme();
  const colors = theme.colors;
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.profile?.id);
  const progress = useQuery({
    queryKey: [...GUIDE_KEY, userId],
    queryFn: () => loadGuideProgress(userId ?? ''),
    enabled: Boolean(userId),
  });

  const data = progress.data;
  if (!data || data.dismissed || !userId) return null;
  const steps = stepsFor(data);
  const doneCount = steps.filter((s) => s.done).length;
  if (doneCount === steps.length) return null;

  const dismiss = () => {
    queryClient.setQueryData<GuideProgress>([...GUIDE_KEY, userId], { ...data, dismissed: true });
    void dismissGuide(userId);
  };

  return (
    <Card>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text variant="heading">Try DawaiYaad in 2 minutes</Text>
          <Text variant="caption" color={colors.textSecondary}>
            {doneCount} of {steps.length} done · each step ticks itself
          </Text>
        </View>
        <IconButton icon="x" accessibilityLabel="Hide this guide" onPress={dismiss} color={colors.textSecondary} />
      </View>
      {steps.map((step, index) => (
        <Pressable
          key={step.label}
          onPress={step.open}
          accessibilityRole="button"
          accessibilityLabel={`Step ${index + 1}: ${step.label}${step.done ? ', done' : ''}`}
          style={({ pressed }) => [styles.step, { borderColor: colors.border }, pressed && styles.pressed]}
        >
          <View
            style={[
              styles.dot,
              step.done
                ? { backgroundColor: theme.accent, borderColor: theme.accent }
                : { borderColor: colors.border },
            ]}
          >
            {step.done ? (
              <Icon name="check" size={14} color={colors.onAccent} />
            ) : (
              <Text variant="caption" color={colors.textSecondary}>
                {index + 1}
              </Text>
            )}
          </View>
          <View style={styles.flex}>
            <Text variant="bodyStrong" color={step.done ? colors.textMuted : colors.text}>
              {step.label}
            </Text>
            <Text variant="caption" color={colors.textSecondary}>
              {step.hint}
            </Text>
          </View>
          <Icon name="chevron-right" size={18} color={colors.textMuted} />
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  flex: { flex: 1, gap: 2 },
  step: {
    minHeight: sizes.touch + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.sm,
  },
  pressed: { opacity: 0.7 },
  dot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
