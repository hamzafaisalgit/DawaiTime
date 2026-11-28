import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { AppHeader, Badge, Button, Card, Screen, Text, TextField } from '@/components';
import { AppearanceCard } from '@/components/AppearanceCard';
import { LanguageCard } from '@/components/LanguageToggle';
import { CarePeopleCard } from '@/components/CarePeopleCard';
import { TimeStepper } from '@/components/TimeStepper';
import { useT, type TranslationKey } from '@/i18n';
import { errorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { minutesToTime, timeToMinutes } from '@/lib/time';
import { useAuthStore } from '@/stores/authStore';
import { spacing, useColors } from '@/theme';

type MealKey = 'breakfast_time' | 'lunch_time' | 'dinner_time' | 'sleep_time';

const MEALS: readonly { key: MealKey; label: TranslationKey; fallback: string }[] = [
  { key: 'breakfast_time', label: 'profile.breakfast', fallback: '08:00:00' },
  { key: 'lunch_time', label: 'profile.lunch', fallback: '13:30:00' },
  { key: 'dinner_time', label: 'profile.dinner', fallback: '20:30:00' },
  { key: 'sleep_time', label: 'profile.sleep', fallback: '23:00:00' },
];

export default function ProfileScreen() {
  const shared = useColors();
  const t = useT();
  const profile = useAuthStore((s) => s.profile);
  const setProfile = useAuthStore((s) => s.setProfile);
  const signOut = useAuthStore((s) => s.signOut);

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [times, setTimes] = useState<Record<MealKey, number>>(() => {
    const entries = MEALS.map(({ key, fallback }) => [key, timeToMinutes(profile?.[key] ?? fallback)]);
    return Object.fromEntries(entries) as Record<MealKey, number>;
  });
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const dirty =
    !!profile &&
    (fullName.trim() !== profile.full_name ||
      phone.trim() !== (profile.phone ?? '') ||
      MEALS.some(({ key }) => minutesToTime(times[key]) !== profile[key].slice(0, 8)));

  const save = async () => {
    if (!profile) return;
    if (fullName.trim().length < 2) {
      setNameError(t('auth.badName'));
      return;
    }
    setNameError(null);
    setSaving(true);
    const { data, error } = await supabase
      .from('profiles')
      .update({
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        breakfast_time: minutesToTime(times.breakfast_time),
        lunch_time: minutesToTime(times.lunch_time),
        dinner_time: minutesToTime(times.dinner_time),
        sleep_time: minutesToTime(times.sleep_time),
      })
      .eq('id', profile.id)
      .select('*')
      .single();
    setSaving(false);
    if (error) {
      Alert.alert(t('profile.saveFailed'), errorMessage(error));
      return;
    }
    setProfile(data);
  };

  const confirmSignOut = () => {
    Alert.alert(t('profile.signOutTitle'), t('profile.signOutBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('profile.signOut'), style: 'destructive', onPress: () => void signOut() },
    ]);
  };

  return (
    <Screen header={<AppHeader title={t('tabs.profile')} back={false} />} edges={['top']}>
      <Card>
        <View style={styles.headerRow}>
          <Text variant="heading" style={styles.flex}>
            {t('profile.details')}
          </Text>
          <Badge
            label={profile?.role === 'caregiver' ? t('welcome.caregiver') : t('welcome.patient')}
            tone="success"
            icon={profile?.role === 'caregiver' ? 'heart' : 'user'}
          />
        </View>
        <TextField label={t('auth.fullName')} value={fullName} onChangeText={setFullName} error={nameError} autoCapitalize="words" />
        <TextField label={t('auth.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      </Card>

      <Card>
        <Text variant="heading">{t('profile.meals')}</Text>
        <Text variant="caption" color={shared.textSecondary}>
          {t('profile.mealsHint')}
        </Text>
        {MEALS.map(({ key, label }) => (
          <TimeStepper
            key={key}
            label={t(label)}
            minutes={times[key]}
            onChange={(value) => setTimes((current) => ({ ...current, [key]: value }))}
          />
        ))}
      </Card>

      <Button label={t('profile.saveChanges')} onPress={save} loading={saving} disabled={!dirty} />
      {profile?.role === 'caregiver' ? <CarePeopleCard /> : null}
      <LanguageCard />
      <AppearanceCard />
      <Button
        label={t('profile.checkAlarms')}
        icon="bell"
        variant="secondary"
        onPress={() => router.push('/alarm-setup')}
      />
      <Button
        label={t('profile.diagnostics')}
        icon="activity"
        variant="ghost"
        size="sm"
        onPress={() => router.push('/alarm-diagnostics')}
      />
      <Button label={t('profile.signOut')} variant="danger" icon="log-out" onPress={confirmSignOut} />
      <Pressable
        onLongPress={() => router.push('/alarm-diagnostics')}
        accessibilityRole="text"
        accessibilityHint={t('profile.diagnosticsHint')}
        style={styles.version}
      >
        <Text variant="caption" color={shared.textMuted} align="center">
          {t('brand.name')} {Constants.expoConfig?.version ?? ''}
        </Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  version: { minHeight: 44, justifyContent: 'center' },
});
