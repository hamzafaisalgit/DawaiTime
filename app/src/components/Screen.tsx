import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { spacing, useRoleTheme, useThemedStyles, type RoleTheme } from '@/theme';

interface ScreenProps {
  children: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  background?: string;
  edges?: Edge[];
  contentStyle?: ViewStyle;
}

export function Screen({
  children,
  header,
  footer,
  scroll = true,
  padded = true,
  background,
  edges = ['top', 'bottom'],
  contentStyle,
}: ScreenProps) {
  const theme = useRoleTheme();
  const styles = useThemedStyles(makeStyles);
  const bodyStyle = [padded && styles.padded, contentStyle];

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: background ?? theme.background }]} edges={edges}>
      {header}
      <KeyboardAvoidingView style={styles.flex} behavior="height">
        {scroll ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={[styles.scrollContent, ...bodyStyle]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.flex, ...bodyStyle]}>{children}</View>
        )}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    root: { flex: 1 },
    flex: { flex: 1 },
    padded: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
    scrollContent: { flexGrow: 1, paddingBottom: spacing.xxl, gap: spacing.md },
    footer: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      backgroundColor: colors.surface,
      gap: spacing.sm,
    },
  });
