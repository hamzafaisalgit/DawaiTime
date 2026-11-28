import { Pressable, StyleSheet, View } from 'react-native';

import { useLanguage, useT, type Language } from '@/i18n';
import { rescheduleAll } from '@/services/alarms';
import { useLanguageStore } from '@/stores/languageStore';
import { radii, sizes, spacing, useRoleTheme, useThemedStyles, type RoleTheme } from '@/theme';

import { Card } from './Card';
import { SegmentedControl } from './SegmentedControl';
import { Text } from './Text';

// Each option is written in its own language so anyone can find theirs.
const OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'ur', label: 'اردو' },
] as const;

export function LanguageToggle() {
  const theme = useRoleTheme();
  const styles = useThemedStyles(makeStyles);
  const language = useLanguage();
  const setLanguage = useLanguageStore((s) => s.setLanguage);

  return (
    <View style={styles.pill} accessibilityRole="radiogroup">
      {OPTIONS.map((option) => {
        const selected = option.value === language;
        return (
          <Pressable
            key={option.value}
            onPress={() => setLanguage(option.value)}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            hitSlop={4}
            style={[styles.segment, selected && { backgroundColor: theme.accent }]}
          >
            <Text variant="label" color={selected ? theme.colors.onAccent : theme.colors.textSecondary}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function LanguageCard() {
  const theme = useRoleTheme();
  const t = useT();
  const language = useLanguage();
  const setLanguage = useLanguageStore((s) => s.setLanguage);

  const change = (next: Language) => {
    setLanguage(next);
    // Scheduled alarms carry their text, so rebuild them in the new language.
    void rescheduleAll().catch(() => undefined);
  };

  return (
    <Card>
      <Text variant="heading">{t('language.title')}</Text>
      <Text variant="caption" color={theme.colors.textSecondary}>
        {t('language.hint')}
      </Text>
      <SegmentedControl<Language>
        options={OPTIONS}
        value={language}
        onChange={change}
        accessibilityLabel={t('language.title')}
      />
    </Card>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    pill: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.chip,
      padding: spacing.xxs + 1,
      gap: spacing.xxs,
    },
    segment: {
      minHeight: sizes.touch - 8,
      minWidth: 72,
      paddingHorizontal: spacing.md,
      borderRadius: radii.chip,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
