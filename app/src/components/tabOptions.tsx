import { StyleSheet, type ColorValue } from 'react-native';

import { fonts, sizes, type RoleTheme } from '@/theme';

import { Icon, type IconName } from './Icon';

export function tabIcon(name: IconName) {
  return function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Icon name={name} size={size - 2} color={String(color)} />;
  };
}

export function tabScreenOptions(theme: RoleTheme, bottomInset: number) {
  const shared = theme.colors;
  return {
    headerShown: false,
    tabBarActiveTintColor: theme.accent,
    tabBarInactiveTintColor: shared.textSecondary,
    tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11 },
    tabBarStyle: {
      height: sizes.tabBarHeight + bottomInset,
      paddingTop: 6,
      paddingBottom: bottomInset + 6,
      backgroundColor: shared.surface,
      borderTopColor: shared.border,
      borderTopWidth: StyleSheet.hairlineWidth,
    },
  } as const;
}
