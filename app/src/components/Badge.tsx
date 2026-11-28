import { StyleSheet, View } from 'react-native';

import { radii, spacing, useRoleTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type BadgeTone = 'success' | 'warning' | 'info' | 'danger' | 'neutral';

interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  icon?: IconName;
}

export function Badge({ label, tone = 'neutral', icon }: BadgeProps) {
  const theme = useRoleTheme();
  const shared = theme.colors;
  const tones: Record<BadgeTone, { bg: string; fg: string }> = {
    success: { bg: shared.successBg, fg: shared.successText },
    warning: { bg: shared.warningBg, fg: shared.warningText },
    info: { bg: theme.accentSoft, fg: theme.accent },
    danger: { bg: shared.dangerBg, fg: shared.danger },
    neutral: { bg: shared.border, fg: shared.textSecondary },
  };
  const { bg, fg } = tones[tone];

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {icon ? <Icon name={icon} size={12} color={fg} /> : null}
      <Text variant="caption" color={fg}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.chip,
  },
});
