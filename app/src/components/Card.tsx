import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { radii, spacing, useRoleTheme, useThemedStyles, type RoleTheme } from '@/theme';

interface CardProps {
  children: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  accessibilityHint?: string;
  selected?: boolean;
  accessibilityLabel?: string;
  /** Applied last, so callers can override the selected border or pressed opacity. */
  style?: ViewStyle;
}

export function Card({
  children,
  onPress,
  onLongPress,
  accessibilityHint,
  selected = false,
  accessibilityLabel,
  style,
}: CardProps) {
  const theme = useRoleTheme();
  const styles = useThemedStyles(makeStyles);
  const selectedStyle = selected && { borderColor: theme.accent, borderWidth: 2 };

  // Only cards with a tap or long-press action are exposed as buttons.
  if (!onPress && !onLongPress) {
    return <View style={[styles.card, selectedStyle, style]}>{children}</View>;
  }

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.card, selectedStyle, pressed && styles.pressed, style]}
    >
      {children}
    </Pressable>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: radii.card,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.lg,
      gap: spacing.sm,
    },
    pressed: { opacity: 0.85 },
  });
