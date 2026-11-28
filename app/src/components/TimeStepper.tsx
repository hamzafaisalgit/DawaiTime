import { StyleSheet, View } from 'react-native';

import { useT } from '@/i18n';
import { formatClock } from '@/lib/time';
import { radii, sizes, spacing, useRoleTheme, useThemedStyles, type RoleTheme } from '@/theme';

import { IconButton } from './IconButton';
import { Text } from './Text';

interface TimeStepperProps {
  label: string;
  minutes: number;
  onChange: (minutes: number) => void;
  step?: number;
}

export function TimeStepper({ label, minutes, onChange, step = 15 }: TimeStepperProps) {
  const theme = useRoleTheme();
  const styles = useThemedStyles(makeStyles);
  const t = useT();

  return (
    <View style={styles.row}>
      <Text variant="bodyStrong" style={styles.label}>
        {label}
      </Text>
      <View style={styles.control}>
        <IconButton
          icon="minus"
          accessibilityLabel={t('common.earlier', { label, step })}
          onPress={() => onChange(minutes - step)}
          color={theme.accent}
        />
        <Text variant="bodyStrong" style={styles.value} align="center" accessibilityLiveRegion="polite">
          {formatClock(minutes)}
        </Text>
        <IconButton
          icon="plus"
          accessibilityLabel={t('common.later', { label, step })}
          onPress={() => onChange(minutes + step)}
          color={theme.accent}
        />
      </View>
    </View>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', minHeight: sizes.touch, gap: spacing.sm },
    label: { flex: 1 },
    control: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.input,
      backgroundColor: colors.surface,
    },
    value: { minWidth: 84 },
  });
