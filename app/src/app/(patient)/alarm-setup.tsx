import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';

import { AppHeader, Badge, Button, Card, Icon, Screen, Text, type BadgeTone } from '@/components';
import {
  checkAlarmPermissions,
  fixPermission,
  markSetupDone,
  type PermissionItem,
  type PermissionStatus,
} from '@/services/alarmPermissions';
import { showToast } from '@/stores/bannerStore';
import { spacing, useColors, useRoleTheme } from '@/theme';

const STATUS_BADGE: Record<PermissionStatus, { label: string; tone: BadgeTone }> = {
  ok: { label: 'Ready', tone: 'success' },
  fix: { label: 'Needs your OK', tone: 'warning' },
  check: { label: 'Check once', tone: 'info' },
  unsupported: { label: 'Not needed on this phone', tone: 'neutral' },
};

export default function AlarmSetupScreen() {
  const shared = useColors();
  const theme = useRoleTheme();
  const [items, setItems] = useState<PermissionItem[] | null>(null);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(() => {
    checkAlarmPermissions()
      .then((next) => {
        setItems(next);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);

  // Statuses change while the user is in system settings; re-check when they come back.
  useEffect(() => {
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  const fix = async (item: PermissionItem) => {
    try {
      await fixPermission(item.key);
    } catch {
      showToast('Could not open settings', 'Open your phone settings and find DawaiYaad.', 'danger');
    }
    refresh();
  };

  const finish = async () => {
    await markSetupDone();
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  };

  const requiredMissing = items?.some((i) => i.required && i.status === 'fix') ?? false;

  return (
    <Screen
      header={<AppHeader title="Alarm settings" subtitle="So reminders ring on time, every time" />}
      footer={
        <>
          <Button label={requiredMissing ? 'Continue anyway' : 'Done'} variant={requiredMissing ? 'secondary' : 'primary'} onPress={() => void finish()} />
          {requiredMissing ? (
            <Text variant="caption" color={shared.warningText} align="center">
              Without these, alarms may be late or silent.
            </Text>
          ) : null}
        </>
      }
    >
      <Text color={shared.textSecondary}>
        Android needs your permission for a few things before medicine alarms can work like a clock
        alarm. Tap Fix next to anything that isn&apos;t ready.
      </Text>

      {!items && !failed ? <ActivityIndicator color={theme.accent} style={styles.loading} /> : null}
      {failed ? (
        <Card>
          <Text>We could not check your alarm settings on this phone.</Text>
          <Button label="Try again" variant="secondary" onPress={refresh} />
        </Card>
      ) : null}

      {items?.map((item) => {
        const badge = STATUS_BADGE[item.status];
        return (
          <Card key={item.key}>
            <View style={styles.row}>
              <Icon
                name={item.status === 'ok' || item.status === 'unsupported' ? 'check-circle' : 'alert-circle'}
                size={22}
                color={item.status === 'ok' || item.status === 'unsupported' ? shared.successText : shared.warningText}
              />
              <View style={styles.flex}>
                <Text variant="bodyStrong">{item.title}</Text>
                <Badge label={badge.label} tone={badge.tone} />
              </View>
              {item.status === 'fix' || item.status === 'check' ? (
                <Button label="Fix" size="sm" fullWidth={false} onPress={() => void fix(item)} />
              ) : null}
            </View>
            <Text variant="caption" color={shared.textSecondary}>
              {item.reason}
            </Text>
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: spacing.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: spacing.xs },
});
