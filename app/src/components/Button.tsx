import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { radii, sizes, spacing, useRoleTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityHint?: string;
  style?: ViewStyle;
  children?: ReactNode;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  fullWidth = true,
  accessibilityHint,
  style,
  children,
}: ButtonProps) {
  const theme = useRoleTheme();
  const inactive = disabled || loading;
  const shared = theme.colors;

  const palette: Record<ButtonVariant, { bg: string; pressed: string; fg: string; border: string }> = {
    primary: { bg: theme.accent, pressed: theme.accentPressed, fg: shared.onAccent, border: theme.accent },
    secondary: { bg: shared.surface, pressed: theme.accentSoft, fg: theme.accent, border: shared.border },
    ghost: { bg: 'transparent', pressed: theme.accentSoft, fg: theme.accent, border: 'transparent' },
    danger: { bg: shared.surface, pressed: shared.dangerBg, fg: shared.danger, border: shared.danger },
  };
  const colors = palette[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: size === 'md' ? sizes.buttonHeight : sizes.buttonHeightSmall,
          backgroundColor: pressed ? colors.pressed : colors.bg,
          borderColor: colors.border,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        inactive && styles.inactive,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.fg} />
      ) : (
        <View style={styles.content}>
          {icon ? <Icon name={icon} size={18} color={colors.fg} /> : null}
          <Text variant="bodyStrong" color={colors.fg} style={styles.label}>
            {label}
          </Text>
          {children}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxs,
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexShrink: 1 },
  label: { flexShrink: 1, textAlign: 'center' },
  inactive: { opacity: 0.5 },
});
