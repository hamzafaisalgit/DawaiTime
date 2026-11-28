import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { AppHeader, Badge, Button, Screen, Text, TextField } from '@/components';
import { useT, type Translate, type TranslationKey } from '@/i18n';
import { authErrorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { spacing, useColors, useRoleTheme } from '@/theme';
import type { UserRole } from '@/types/models';

type SignupRole = Exclude<UserRole, 'admin'>;

const ROLE_LABELS: Record<SignupRole, TranslationKey> = {
  patient: 'welcome.patient',
  caregiver: 'welcome.caregiver',
  pharmacy: 'welcome.pharmacy',
};

interface FieldErrors {
  fullName?: string;
  phone?: string;
  email?: string;
  password?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseRole(value: unknown): SignupRole {
  return value === 'caregiver' || value === 'pharmacy' ? value : 'patient';
}

function validate(
  t: Translate,
  fullName: string,
  phone: string,
  email: string,
  password: string,
): FieldErrors {
  const errors: FieldErrors = {};
  if (fullName.trim().length < 2) errors.fullName = t('auth.badName');
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 13) {
    errors.phone = t('auth.badPhone');
  }
  if (!EMAIL.test(email.trim())) errors.email = t('auth.badEmail');
  if (password.length < 6) errors.password = t('auth.shortPassword');
  return errors;
}

export default function SignUpScreen() {
  const shared = useColors();
  const t = useT();
  const params = useLocalSearchParams<{ role?: string }>();
  const role = parseRole(params.role);
  const accent = useRoleTheme(role === 'pharmacy' ? 'pharmacy' : 'patient').accent;

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSignUp = async () => {
    const found = validate(t, fullName, phone, email, password);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;

    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: { data: { role, full_name: fullName.trim(), phone: phone.trim() } },
    });
    setLoading(false);

    if (error) {
      const message = authErrorMessage(error);
      if (message === t('errors.accountExists')) setErrors({ email: message });
      else setFormError(message);
      return;
    }
    // With email confirmation on, Supabase returns a user but no session.
    if (!data.session) {
      Alert.alert(t('auth.confirmTitle'), t('auth.confirmBody'), [
        { text: t('common.ok'), onPress: () => router.replace('/sign-in') },
      ]);
    }
  };

  return (
    <Screen
      header={<AppHeader title={t('auth.createTitle')} />}
      footer={
        <>
          <Button label={t('auth.createTitle')} onPress={handleSignUp} loading={loading} />
          <Pressable
            onPress={() => router.replace('/sign-in')}
            accessibilityRole="link"
            style={styles.link}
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
      <View style={styles.intro}>
        <Badge
          label={t('auth.signingUpAs', { role: t(ROLE_LABELS[role]) })}
          tone={role === 'pharmacy' ? 'info' : 'success'}
        />
        {role === 'pharmacy' ? (
          <Text variant="caption" color={shared.textSecondary}>
            {t('auth.pharmacyNote')}
          </Text>
        ) : null}
      </View>
      <TextField
        label={t('auth.fullName')}
        value={fullName}
        onChangeText={setFullName}
        error={errors.fullName}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        placeholder="Ayesha Khan"
      />
      <TextField
        label={t('auth.phone')}
        value={phone}
        onChangeText={setPhone}
        error={errors.phone}
        keyboardType="phone-pad"
        autoComplete="tel"
        placeholder="0300 1234567"
      />
      <TextField
        label={t('auth.email')}
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        placeholder="you@example.com"
      />
      <TextField
        label={t('auth.password')}
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        hint={t('auth.passwordHint')}
      />
      {formError ? (
        <Text variant="bodyStrong" color={shared.danger} accessibilityLiveRegion="polite">
          {formError}
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { gap: spacing.sm, paddingBottom: spacing.xs },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
