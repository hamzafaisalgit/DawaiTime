import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { useT } from '@/i18n';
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
  const t = useT();

  const test = async (minutes: Delay) => {
    setBusy(minutes);
    try {
      const at = await scheduleTestAlarm(minutes * 60_000);
      if (userId) {
        void markTestAlarmDone(userId).then(() =>
          queryClient.invalidateQueries({ queryKey: GUIDE_KEY }),
        );
      }
      const time = formatClockTime(at.toISOString());
      showToast(
        t('testAlarm.set'),
        minutes === 3 ? t('testAlarm.ring3', { time }) : t('testAlarm.ring1', { time }),
      );
    } catch (error) {
      if (error instanceof ExactAlarmsDisabledError) {
        Alert.alert(t('testAlarm.allowFirst'), error.message, [
          { text: t('common.notNow'), style: 'cancel' },
          { text: t('testAlarm.openSettings'), onPress: () => router.push('/alarm-setup') },
        ]);
      } else {
        Alert.alert(t('testAlarm.failed'), errorMessage(error));
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.wrap}>
      <Button
        label={t('testAlarm.in1')}
        icon="clock"
        variant={primary ? 'primary' : 'secondary'}
        onPress={() => void test(1)}
        loading={busy === 1}
        disabled={busy !== null}
      />
      <Button
        label={t('testAlarm.in3')}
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
