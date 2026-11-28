import notifee, {
  AndroidImportance,
  AndroidNotificationSetting,
  AuthorizationStatus,
  TriggerType,
  type NativeAndroidChannel,
  type TriggerNotification,
} from '@notifee/react-native';
import Constants from 'expo-constants';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Platform, StyleSheet, View } from 'react-native';

import { AppHeader, Button, Card, Screen, Text } from '@/components';
import { ALARM_CHANNEL, isAlarmChannel, rescheduleAll } from '@/services/alarms';
import { showToast } from '@/stores/bannerStore';
import { spacing, useColors, useRoleTheme } from '@/theme';

type PowerManagerInfo = Awaited<ReturnType<typeof notifee.getPowerManagerInfo>>;

interface Diagnostics {
  notifications: string;
  exactAlarms: string;
  batteryOptimised: string;
  power: PowerManagerInfo | null;
  channels: NativeAndroidChannel[];
  triggers: TriggerNotification[];
  clips: string[];
}

const IMPORTANCE: Record<number, string> = {
  [AndroidImportance.NONE]: 'none',
  [AndroidImportance.MIN]: 'min',
  [AndroidImportance.LOW]: 'low',
  [AndroidImportance.DEFAULT]: 'default',
  [AndroidImportance.HIGH]: 'high',
};

async function collect(): Promise<Diagnostics> {
  const settings = await notifee.getNotificationSettings();
  const [battery, power, channels, triggers] = await Promise.all([
    notifee.isBatteryOptimizationEnabled().catch(() => null),
    notifee.getPowerManagerInfo().catch(() => null),
    notifee.getChannels().catch(() => [] as NativeAndroidChannel[]),
    notifee.getTriggerNotifications().catch(() => [] as TriggerNotification[]),
  ]);
  return {
    notifications:
      settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ? 'allowed' : 'NOT allowed',
    exactAlarms:
      settings.android.alarm === AndroidNotificationSetting.ENABLED
        ? 'allowed'
        : settings.android.alarm === AndroidNotificationSetting.NOT_SUPPORTED
          ? 'not needed (Android < 12)'
          : 'NOT allowed',
    batteryOptimised: battery === null ? 'unknown' : battery ? 'ON (may stop alarms)' : 'off',
    power,
    channels: channels.filter((c) => c.id.startsWith('dose-alarms')),
    triggers: [...triggers].sort((a, b) => triggerTime(a) - triggerTime(b)),
    clips: (Constants.expoConfig?.extra?.alarmClips as string[] | undefined) ?? [],
  };
}

function triggerTime(t: TriggerNotification): number {
  return t.trigger.type === TriggerType.TIMESTAMP ? t.trigger.timestamp : 0;
}

function Row({ label, value }: { label: string; value: string }) {
  const shared = useColors();
  return (
    <View style={styles.row}>
      <Text variant="caption" color={shared.textSecondary} style={styles.label}>
        {label}
      </Text>
      <Text variant="label" style={styles.value} selectable>
        {value}
      </Text>
    </View>
  );
}

export default function AlarmDiagnosticsScreen() {
  const shared = useColors();
  const theme = useRoleTheme();
  const [data, setData] = useState<Diagnostics | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    collect()
      .then(setData)
      .catch(() => showToast('Could not read alarm settings', undefined, 'danger'));
  }, []);

  useEffect(() => {
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  const reschedule = async () => {
    setBusy(true);
    try {
      await rescheduleAll();
      showToast('Alarms rescheduled');
    } catch (error) {
      showToast('Could not reschedule', error instanceof Error ? error.message : undefined, 'danger');
    } finally {
      setBusy(false);
      refresh();
    }
  };

  return (
    <Screen
      header={<AppHeader title="Alarm diagnostics" subtitle="For checking why an alarm didn't ring" />}
      footer={<Button label="Reschedule now" icon="refresh-cw" onPress={() => void reschedule()} loading={busy} />}
    >
      {!data ? <ActivityIndicator color={theme.accent} style={styles.loading} /> : null}
      {data ? (
        <>
          <Card>
            <Text variant="heading">Permissions</Text>
            <Row label="Notifications" value={data.notifications} />
            <Row label="Exact alarms" value={data.exactAlarms} />
            <Row label="Battery optimisation" value={data.batteryOptimised} />
            <Row label="Android version" value={String(Platform.Version)} />
          </Card>

          <Card>
            <Text variant="heading">Power manager</Text>
            <Row label="Manufacturer" value={data.power?.manufacturer ?? 'unknown'} />
            <Row label="Model" value={data.power?.model ?? 'unknown'} />
            <Row label="Settings screen" value={data.power?.activity ?? 'none reported'} />
          </Card>

          <Card>
            <Text variant="heading">Alarm channels</Text>
            <Row label="Expected" value={ALARM_CHANNEL} />
            <Row label="Clips in build" value={data.clips.length ? data.clips.join(', ') : 'none (default alarm tone)'} />
            {data.channels.length === 0 ? (
              <Text color={shared.danger}>No alarm channel yet. Tap Reschedule now.</Text>
            ) : null}
            {data.channels.map((channel) => (
              <View key={channel.id} style={styles.block}>
                <Text variant="bodyStrong">{channel.id}</Text>
                <Row label="Importance" value={IMPORTANCE[channel.importance ?? -1] ?? String(channel.importance)} />
                <Row label="Sound" value={channel.sound ?? channel.soundURI ?? 'none'} />
                <Row label="Blocked" value={channel.blocked ? 'YES' : 'no'} />
                <Row label="In use" value={isAlarmChannel(channel.id) ? 'yes' : 'old channel'} />
              </View>
            ))}
          </Card>

          <Card>
            <Text variant="heading">Scheduled alarms ({data.triggers.length})</Text>
            {data.triggers.length === 0 ? (
              <Text color={shared.textSecondary}>Nothing scheduled.</Text>
            ) : null}
            {data.triggers.map((t) => {
              const at = triggerTime(t);
              return (
                <Row
                  key={t.notification.id ?? String(at)}
                  label={t.notification.id ?? '—'}
                  value={at ? new Date(at).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'not a timed trigger'}
                />
              );
            })}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: spacing.xl },
  row: { flexDirection: 'row', gap: spacing.sm, paddingVertical: 2 },
  label: { width: 130 },
  value: { flex: 1 },
  block: { gap: 2, paddingTop: spacing.sm },
});
