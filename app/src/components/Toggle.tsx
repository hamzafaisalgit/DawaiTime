import { StyleSheet, Switch, View } from 'react-native';

import { sizes, spacing, useRoleTheme } from '@/theme';

import { Text } from './Text';

interface ToggleProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  label?: string;
  description?: string;
  accessibilityLabel?: string;
  disabled?: boolean;
}

export function Toggle({
  value,
  onValueChange,
  label,
  description,
  accessibilityLabel,
  disabled,
}: ToggleProps) {
  const theme = useRoleTheme();
  const shared = theme.colors;
  const control = (
    <Switch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel ?? label}
      trackColor={{ false: shared.border, true: theme.accent }}
      thumbColor={shared.white}
    />
  );

  if (!label) return control;

  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text variant="bodyStrong">{label}</Text>
        {description ? (
          <Text variant="caption" color={shared.textSecondary}>
            {description}
          </Text>
        ) : null}
      </View>
      {control}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: sizes.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  text: { flex: 1 },
});
