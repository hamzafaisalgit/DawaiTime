import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Icon, Screen, Text, type IconName } from '@/components';
import { LanguageToggle } from '@/components/LanguageToggle';
import { useT, type TranslationKey } from '@/i18n';
import { useAuthStore } from '@/stores/authStore';
import { rolePalettes, spacing, useColors, useRoleTheme, useThemedStyles, type RoleKey, type RoleTheme } from '@/theme';
import type { UserRole } from '@/types/models';

type SignupRole = Exclude<UserRole, 'admin'>;

const ROLES: readonly {
  role: SignupRole;
  title: TranslationKey;
  description: TranslationKey;
  icon: IconName;
  palette: RoleKey;
}[] = [
  {
    role: 'patient',
    title: 'welcome.patient',
    description: 'welcome.patientDesc',
    icon: 'user',
    palette: 'patient',
  },
  {
    role: 'caregiver',
    title: 'welcome.caregiver',
    description: 'welcome.caregiverDesc',
    icon: 'heart',
    palette: 'patient',
  },
  {
    role: 'pharmacy',
    title: 'welcome.pharmacy',
    description: 'welcome.pharmacyDesc',
    icon: 'plus-square',
    palette: 'pharmacy',
  },
];

export default function WelcomeScreen() {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const t = useT();
  const [selected, setSelected] = useState<SignupRole>('patient');
  const patientTheme = useRoleTheme('patient');
  const palettes = rolePalettes[patientTheme.scheme];
  const accent = palettes[ROLES.find((r) => r.role === selected)?.palette ?? 'patient'].accent;

  return (
    <Screen
      footer={
        <>
          <Button
            label={t('common.continue')}
            onPress={() => router.push({ pathname: '/sign-up', params: { role: selected } })}
          />
          <Pressable
            onPress={() => router.push('/sign-in')}
            accessibilityRole="link"
            style={styles.signInLink}
          >
            <Text color={shared.textSecondary}>
              {t('welcome.haveAccount')}{' '}
              <Text variant="bodyStrong" color={accent}>
                {t('welcome.signIn')}
              </Text>
            </Text>
          </Pressable>
        </>
      }
    >
      <View style={styles.languageRow}>
        <LanguageToggle />
      </View>
      <View style={styles.hero}>
        <View style={[styles.logo, { backgroundColor: patientTheme.accent }]}>
          <Icon name="clipboard" size={26} color={shared.onAccent} />
        </View>
        <Text variant="display">{t('brand.name')}</Text>
        <Text color={shared.textSecondary}>{t('welcome.tagline')}</Text>
      </View>

      <Text variant="label" color={shared.textSecondary} style={styles.sectionLabel}>
        {t('welcome.iAm')}
      </Text>
      {ROLES.map((item) => {
        const palette = palettes[item.palette];
        const isSelected = item.role === selected;
        return (
          <Card
            key={item.role}
            onPress={() => setSelected(item.role)}
            selected={isSelected}
            accessibilityLabel={`${t(item.title)}. ${t(item.description)}`}
            style={isSelected ? { borderColor: palette.accent } : undefined}
          >
            <View style={styles.roleRow}>
              <View style={[styles.roleIcon, { backgroundColor: palette.accentSoft }]}>
                <Icon name={item.icon} size={22} color={palette.accent} />
              </View>
              <View style={styles.roleText}>
                <Text variant="heading">{t(item.title)}</Text>
                <Text variant="caption" color={shared.textSecondary}>
                  {t(item.description)}
                </Text>
              </View>
              <Icon
                name={isSelected ? 'check-circle' : 'circle'}
                size={22}
                color={isSelected ? palette.accent : shared.border}
              />
            </View>
          </Card>
        );
      })}

      {__DEV__ ? <DevPreview /> : null}
    </Screen>
  );
}

function DevPreview() {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const setPreviewRole = useAuthStore((s) => s.setPreviewRole);

  return (
    <View style={styles.dev}>
      <Text variant="caption" color={shared.textMuted}>
        Development only: browse screens without an account
      </Text>
      <View style={styles.devButtons}>
        <Button label="Preview patient" size="sm" variant="ghost" fullWidth={false} onPress={() => setPreviewRole('patient')} />
        <Button label="Preview pharmacy" size="sm" variant="ghost" fullWidth={false} onPress={() => setPreviewRole('pharmacy')} />
      </View>
    </View>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    languageRow: { alignItems: 'flex-end', paddingTop: spacing.sm },
    hero: { gap: spacing.sm, paddingTop: spacing.sm, paddingBottom: spacing.lg },
    logo: {
      width: 52,
      height: 52,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    sectionLabel: { marginTop: spacing.sm },
    roleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    roleIcon: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    roleText: { flex: 1, gap: 2 },
    signInLink: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    dev: {
      marginTop: spacing.lg,
      padding: spacing.md,
      borderRadius: 12,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.border,
      gap: spacing.xs,
    },
    devButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  });
