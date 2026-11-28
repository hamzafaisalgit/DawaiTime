import { StyleSheet, View } from 'react-native';

import { spacing, useRoleTheme } from '@/theme';

import { Icon } from './Icon';
import { Text } from './Text';

export type StepState = 'done' | 'current' | 'upcoming' | 'blocked';

export interface TimelineStep {
  label: string;
  description?: string;
  state: StepState;
}

export function StatusTimeline({ steps }: { steps: readonly TimelineStep[] }) {
  const theme = useRoleTheme();
  const shared = theme.colors;

  return (
    <View>
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1;
        const dotColor =
          step.state === 'done'
            ? theme.accent
            : step.state === 'current'
              ? theme.accentSoft
              : step.state === 'blocked'
                ? shared.dangerBg
                : shared.surface;
        const borderColor =
          step.state === 'upcoming'
            ? shared.border
            : step.state === 'blocked'
              ? shared.danger
              : theme.accent;

        return (
          <View key={step.label} style={styles.row}>
            <View style={styles.rail}>
              <View style={[styles.dot, { backgroundColor: dotColor, borderColor }]}>
                {step.state === 'done' ? <Icon name="check" size={14} color={shared.onAccent} /> : null}
                {step.state === 'blocked' ? <Icon name="x" size={14} color={shared.danger} /> : null}
              </View>
              {!isLast ? (
                <View
                  style={[
                    styles.line,
                    { backgroundColor: step.state === 'done' ? theme.accent : shared.border },
                  ]}
                />
              ) : null}
            </View>
            <View style={[styles.body, !isLast && styles.bodySpacing]}>
              <Text
                variant="bodyStrong"
                color={step.state === 'upcoming' ? shared.textMuted : shared.text}
              >
                {step.label}
              </Text>
              {step.description ? (
                <Text variant="caption" color={shared.textSecondary}>
                  {step.description}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  rail: { alignItems: 'center', width: 24 },
  dot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: { width: 2, flex: 1, minHeight: 20 },
  body: { flex: 1, paddingTop: 1 },
  bodySpacing: { paddingBottom: spacing.xl },
});
