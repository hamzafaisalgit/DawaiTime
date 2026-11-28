import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { AppHeader, Button, Screen, Text, TextField } from '@/components';
import { authErrorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { useColors, useRoleTheme } from '@/theme';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignInScreen() {
  const shared = useColors();
  const patientAccent = useRoleTheme('patient').accent;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSignIn = async () => {
    const badEmail = EMAIL.test(email.trim()) ? null : 'Please enter a valid email address.';
    const badPassword = password ? null : 'Please enter your password.';
    setEmailError(badEmail);
    setPasswordError(badPassword);
    setFormError(null);
    if (badEmail || badPassword) return;

    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    // On success the auth listener loads the profile and the router moves on.
    if (error) {
      setLoading(false);
      setFormError(authErrorMessage(error));
    }
  };

  return (
    <Screen
      header={<AppHeader title="Sign in" subtitle="Welcome back" />}
      footer={
        <>
          <Button label="Sign in" onPress={handleSignIn} loading={loading} />
          <Pressable
            onPress={() => router.replace('/')}
            accessibilityRole="link"
            style={styles.link}
          >
            <Text color={shared.textSecondary}>
              New to DawaiYaad?{' '}
              <Text variant="bodyStrong" color={patientAccent}>
                Create an account
              </Text>
            </Text>
          </Pressable>
        </>
      }
    >
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={emailError}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        placeholder="you@example.com"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={passwordError}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        onSubmitEditing={handleSignIn}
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
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
