import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing, useColors } from '@/theme';

import { IconButton } from './IconButton';
import { Text } from './Text';

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  back?: boolean;
  /** Overrides the default action when the back button is pressed. */
  onBack?: () => void;
  /** Content shown after the title, such as screen-specific actions. */
  right?: ReactNode;
}

export function AppHeader({ title, subtitle, back = true, onBack, right }: AppHeaderProps) {
  const colors = useColors();
  // A screen opened directly may have no navigation history to return to.
  const handleBack = onBack ?? (() => (router.canGoBack() ? router.back() : undefined));

  return (
    <View style={styles.row}>
      {back ? (
        <IconButton icon="arrow-left" accessibilityLabel="Go back" onPress={handleBack} />
      ) : null}
      <View style={[styles.titles, !back && styles.titlesNoBack]}>
        <Text variant="heading" numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" color={colors.textSecondary} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: spacing.sm,
    gap: spacing.xs,
  },
  titles: { flex: 1 },
  titlesNoBack: { paddingLeft: spacing.sm },
  right: { flexDirection: 'row', alignItems: 'center' },
});
