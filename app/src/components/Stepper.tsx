import { StyleSheet, View } from 'react-native';

import { useT } from '@/i18n';
import { radii, spacing, useRoleTheme, useThemedStyles, type RoleTheme } from '@/theme';

import { IconButton } from './IconButton';
import { Text } from './Text';

interface StepperProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  // Either a fixed list of allowed values, or a numeric range.
  options?: readonly number[];
  min?: number;
  max?: number;
  step?: number;
  format?: (value: number) => string;
  compact?: boolean;
}

function nextFromOptions(options: readonly number[], value: number, direction: 1 | -1): number {
  const sorted = [...options].sort((a, b) => a - b);
  if (direction === 1) return sorted.find((o) => o > value) ?? value;
  return [...sorted].reverse().find((o) => o < value) ?? value;
}

export function Stepper({
  label,
  value,
  onChange,
  options,
  min = 0,
  max = 999,
  step = 1,
  format = String,
  compact = false,
}: StepperProps) {
  const theme = useRoleTheme();
  const styles = useThemedStyles(makeStyles);
  const t = useT();
  const shared = theme.colors;
  const step1 = (direction: 1 | -1) =>
    options
      ? nextFromOptions(options, value, direction)
      : Math.min(max, Math.max(min, value + direction * step));
  const lower = step1(-1);
  const higher = step1(1);

  return (
    <View style={[styles.wrap, compact && styles.compact]}>
      <Text variant="caption" color={shared.textSecondary}>
        {label}
      </Text>
      <View style={styles.control}>
        <IconButton
          icon="minus"
          accessibilityLabel={t('common.decrease', { label })}
          onPress={() => onChange(lower)}
          color={lower === value ? shared.border : theme.accent}
          size={18}
        />
        <Text variant="bodyStrong" align="center" style={styles.value} accessibilityLiveRegion="polite">
          {format(value)}
        </Text>
        <IconButton
          icon="plus"
          accessibilityLabel={t('common.increase', { label })}
          onPress={() => onChange(higher)}
          color={higher === value ? shared.border : theme.accent}
          size={18}
        />
      </View>
    </View>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    wrap: { gap: spacing.xs },
    compact: { flex: 1 },
    control: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.input,
      backgroundColor: colors.surface,
    },
    value: { flex: 1, minWidth: 28 },
  });
