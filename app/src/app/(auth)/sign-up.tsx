import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { AppHeader, Badge, Button, Screen, Text, TextField } from '@/components';
import { authErrorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { spacing, useColors, useRoleTheme } from '@/theme';
import type { UserRole } from '@/types/models';

type SignupRole = Exclude<UserRole, 'admin'>;

const ROLE_LABELS: Record<SignupRole, string> = {
  patient: 'Patient',
  caregiver: 'Caregiver',
  pharmacy: 'Pharmacy',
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

function validate(fullName: string, phone: string, email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (fullName.trim().length < 2) errors.fullName = 'Please enter your full name.';
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 13) {
    errors.phone = 'Enter a valid phone number, e.g. 0300 1234567.';
  }
  if (!EMAIL.test(email.trim())) errors.email = 'Please enter a valid email address.';
  if (password.length < 6) errors.password = 'Password must be at least 6 characters.';
  return errors;
}

export default function SignUpScreen() {
  const shared = useColors();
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
    const found = validate(fullName, phone, email, password);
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
      if (message.includes('already exists')) setErrors({ email: message });
      else setFormError(message);
      return;
    }
    // With email confirmation on, Supabase returns a user but no session.
    if (!data.session) {
      Alert.alert('Confirm your email', 'We sent a link to your email. Open it, then sign in.', [
        { text: 'OK', onPress: () => router.replace('/sign-in') },
      ]);
    }
  };

  return (
    <Screen
      header={<AppHeader title="Create account" />}
      footer={
        <>
          <Button label="Create account" onPress={handleSignUp} loading={loading} />
          <Pressable
            onPress={() => router.replace('/sign-in')}
            accessibilityRole="link"
            style={styles.link}
          >
            <Text color={shared.textSecondary}>
              Already have an account?{' '}
              <Text variant="bodyStrong" color={accent}>
                Sign in
              </Text>
            </Text>
          </Pressable>
        </>
      }
    >
      <View style={styles.intro}>
        <Badge label={`Signing up as ${ROLE_LABELS[role]}`} tone={role === 'pharmacy' ? 'info' : 'success'} />
        {role === 'pharmacy' ? (
          <Text variant="caption" color={shared.textSecondary}>
            Use the pharmacist or owner&apos;s details. You will add shop documents next.
          </Text>
        ) : null}
      </View>
      <TextField
        label="Full name"
        value={fullName}
        onChangeText={setFullName}
        error={errors.fullName}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        placeholder="Ayesha Khan"
      />
      <TextField
        label="Phone"
        value={phone}
        onChangeText={setPhone}
        error={errors.phone}
        keyboardType="phone-pad"
        autoComplete="tel"
        placeholder="0300 1234567"
      />
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        placeholder="you@example.com"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        hint="At least 6 characters"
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
