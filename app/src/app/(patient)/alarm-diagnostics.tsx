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
import { translate, useT } from '@/i18n';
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
      settings.authorizationStatus === AuthorizationStatus.AUTHORIZED
        ? translate('diag.allowed')
        : translate('diag.notAllowed'),
    exactAlarms:
      settings.android.alarm === AndroidNotificationSetting.ENABLED
        ? translate('diag.allowed')
        : settings.android.alarm === AndroidNotificationSetting.NOT_SUPPORTED
          ? translate('diag.notNeeded')
          : translate('diag.notAllowed'),
    batteryOptimised:
      battery === null
        ? translate('diag.unknown')
        : battery
          ? translate('diag.batteryOn')
          : translate('diag.off'),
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
  const t = useT();
  const [data, setData] = useState<Diagnostics | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    collect()
      .then(setData)
      .catch(() => showToast(translate('diag.readFailed'), undefined, 'danger'));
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
      showToast(t('diag.rescheduled'));
    } catch (error) {
      showToast(t('diag.rescheduleFailed'), error instanceof Error ? error.message : undefined, 'danger');
    } finally {
      setBusy(false);
      refresh();
    }
  };

  return (
    <Screen
      header={<AppHeader title={t('diag.title')} subtitle={t('diag.subtitle')} />}
      footer={<Button label={t('diag.reschedule')} icon="refresh-cw" onPress={() => void reschedule()} loading={busy} />}
    >
      {!data ? <ActivityIndicator color={theme.accent} style={styles.loading} /> : null}
      {data ? (
        <>
          <Card>
            <Text variant="heading">{t('diag.permissions')}</Text>
            <Row label={t('diag.notifications')} value={data.notifications} />
            <Row label={t('diag.exact')} value={data.exactAlarms} />
            <Row label={t('diag.battery')} value={data.batteryOptimised} />
            <Row label={t('diag.android')} value={String(Platform.Version)} />
          </Card>

          <Card>
            <Text variant="heading">{t('diag.power')}</Text>
            <Row label={t('diag.maker')} value={data.power?.manufacturer ?? t('diag.unknown')} />
            <Row label={t('diag.model')} value={data.power?.model ?? t('diag.unknown')} />
            <Row label={t('diag.settingsScreen')} value={data.power?.activity ?? t('diag.noneReported')} />
          </Card>

          <Card>
            <Text variant="heading">{t('diag.channels')}</Text>
            <Row label={t('diag.expected')} value={ALARM_CHANNEL} />
            <Row label={t('diag.clips')} value={data.clips.length ? data.clips.join(', ') : t('diag.noClips')} />
            {data.channels.length === 0 ? (
              <Text color={shared.danger}>{t('diag.noChannel')}</Text>
            ) : null}
            {data.channels.map((channel) => (
              <View key={channel.id} style={styles.block}>
                <Text variant="bodyStrong">{channel.id}</Text>
                <Row label={t('diag.importance')} value={IMPORTANCE[channel.importance ?? -1] ?? String(channel.importance)} />
                <Row label={t('diag.sound')} value={channel.sound ?? channel.soundURI ?? t('diag.none')} />
                <Row label={t('diag.blocked')} value={channel.blocked ? t('diag.yes') : t('diag.no')} />
                <Row label={t('diag.inUse')} value={isAlarmChannel(channel.id) ? t('diag.yesLower') : t('diag.oldChannel')} />
              </View>
            ))}
          </Card>

          <Card>
            <Text variant="heading">{t('diag.scheduled', { count: data.triggers.length })}</Text>
            {data.triggers.length === 0 ? (
              <Text color={shared.textSecondary}>{t('diag.nothing')}</Text>
            ) : null}
            {data.triggers.map((trigger) => {
              const at = triggerTime(trigger);
              return (
                <Row
                  key={trigger.notification.id ?? String(at)}
                  label={trigger.notification.id ?? '—'}
                  value={at ? new Date(at).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : t('diag.notTimed')}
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
