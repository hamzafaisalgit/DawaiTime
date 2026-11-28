import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useT, type Translate } from '@/i18n';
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

function stepsFor(p: GuideProgress, t: Translate): GuideStep[] {
  const latest = p.prescriptions[0];
  const find = (...statuses: string[]) => p.prescriptions.find((rx) => statuses.includes(rx.status));
  const scanned = find('scanned');
  const waiting = find('sent', 'verified', 'corrected', 'unreadable');
  const forAlarms = find('collected', 'reserved') ?? latest;

  return [
    {
      label: t('guide.scan'),
      hint: t('guide.scanHint'),
      done: p.prescriptions.length > 0,
      open: () => router.push('/scan'),
    },
    {
      label: t('guide.send'),
      hint: t('guide.sendHint'),
      done: p.sent,
      open: () =>
        scanned ? router.push({ pathname: '/review', params: { id: scanned.id } }) : router.push('/scan'),
    },
    {
      label: t('guide.reserve'),
      hint: t('guide.reserveHint'),
      done: p.reserved,
      open: () =>
        waiting
          ? router.push({ pathname: '/replies', params: { id: waiting.id } })
          : latest
            ? router.push(routeForStatus(latest.status, latest.id))
            : router.push('/scan'),
    },
    {
      label: t('guide.alarms'),
      hint: t('guide.alarmsHint'),
      done: p.alarms,
      open: () =>
        forAlarms
          ? router.push({ pathname: '/schedule', params: { id: forAlarms.id } })
          : router.push('/scan'),
    },
    {
      label: t('guide.test'),
      hint: t('guide.testHint'),
      done: p.testAlarm,
      open: () => router.push('/alarms'),
    },
  ];
}

export function JudgeGuide() {
  const theme = useRoleTheme();
  const colors = theme.colors;
  const t = useT();
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.profile?.id);
  const progress = useQuery({
    queryKey: [...GUIDE_KEY, userId],
    queryFn: () => loadGuideProgress(userId ?? ''),
    enabled: Boolean(userId),
  });

  const data = progress.data;
  if (!data || data.dismissed || !userId) return null;
  const steps = stepsFor(data, t);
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
          <Text variant="heading">{t('guide.title')}</Text>
          <Text variant="caption" color={colors.textSecondary}>
            {t('guide.progress', { done: doneCount, total: steps.length })}
          </Text>
        </View>
        <IconButton icon="x" accessibilityLabel={t('guide.hide')} onPress={dismiss} color={colors.textSecondary} />
      </View>
      {steps.map((step, index) => (
        <Pressable
          key={step.label}
          onPress={step.open}
          accessibilityRole="button"
          accessibilityLabel={t(step.done ? 'guide.stepDoneA11y' : 'guide.stepA11y', { n: index + 1, label: step.label })}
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
