import { forwardRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { fonts, radii, sizes, spacing, useRoleTheme, useThemedStyles, type RoleTheme } from '@/theme';

import { Text } from './Text';

interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string | null;
  hint?: string;
}

export const TextField = forwardRef<ComponentRef<typeof TextInput>, TextFieldProps>(function TextField(
  { label, error, hint, multiline, style, onFocus, onBlur, ...rest },
  ref,
) {
  const theme = useRoleTheme();
  const styles = useThemedStyles(makeStyles);
  const shared = theme.colors;
  const [focused, setFocused] = useState(false);
  const borderColor = error ? shared.danger : focused ? theme.accent : shared.border;

  return (
    <View style={styles.wrap}>
      <Text variant="label" color={shared.textSecondary}>
        {label}
      </Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor={shared.textMuted}
        selectionColor={theme.accent}
        multiline={multiline}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[styles.input, multiline && styles.multiline, { borderColor }, style]}
        {...rest}
      />
      {error ? (
        <Text variant="caption" color={shared.danger}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" color={shared.textMuted}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    wrap: { gap: spacing.xs + 2 },
    input: {
      minHeight: sizes.inputHeight,
      borderWidth: 1,
      borderRadius: radii.input,
      backgroundColor: colors.surface,
      paddingHorizontal: spacing.md + 2,
      fontFamily: fonts.medium,
      fontSize: 15,
      color: colors.text,
    },
    multiline: { minHeight: 96, paddingVertical: spacing.md, textAlignVertical: 'top' },
  });
