import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { errorMessage } from '@/lib/errors';
import { formatClockTime } from '@/lib/format';
import { ExactAlarmsDisabledError, scheduleTestAlarm } from '@/services/alarms';
import { GUIDE_KEY, markTestAlarmDone } from '@/services/judgeGuide';
import { useAuthStore } from '@/stores/authStore';
import { showToast } from '@/stores/bannerStore';
import { spacing } from '@/theme';

import { Button } from './Button';

type Delay = 1 | 3;

export function TestAlarmButtons({ primary = false }: { primary?: boolean }) {
  const [busy, setBusy] = useState<Delay | null>(null);
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.profile?.id);

  const test = async (minutes: Delay) => {
    setBusy(minutes);
    try {
      const at = await scheduleTestAlarm(minutes * 60_000);
      if (userId) {
        void markTestAlarmDone(userId).then(() =>
          queryClient.invalidateQueries({ queryKey: GUIDE_KEY }),
        );
      }
      showToast(
        'Test alarm set',
        minutes === 3
          ? `It rings at ${formatClockTime(at.toISOString())}. Close the app and lock the phone now.`
          : `It rings at ${formatClockTime(at.toISOString())}. Lock the phone to see it full screen.`,
      );
    } catch (error) {
      if (error instanceof ExactAlarmsDisabledError) {
        Alert.alert('Allow alarms first', error.message, [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open alarm settings', onPress: () => router.push('/alarm-setup') },
        ]);
      } else {
        Alert.alert('Could not set the test alarm', errorMessage(error));
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.wrap}>
      <Button
        label="Test alarm in 1 minute"
        icon="clock"
        variant={primary ? 'primary' : 'secondary'}
        onPress={() => void test(1)}
        loading={busy === 1}
        disabled={busy !== null}
      />
      <Button
        label="Test alarm in 3 minutes (close the app now)"
        icon="moon"
        variant="ghost"
        size="sm"
        onPress={() => void test(3)}
        loading={busy === 3}
        disabled={busy !== null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
});
