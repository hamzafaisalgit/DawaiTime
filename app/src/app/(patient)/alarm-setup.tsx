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
import { useT, type TranslationKey } from '@/i18n';
import { showToast } from '@/stores/bannerStore';
import { spacing, useColors, useRoleTheme } from '@/theme';

const STATUS_BADGE: Record<PermissionStatus, { label: TranslationKey; tone: BadgeTone }> = {
  ok: { label: 'setup.ready', tone: 'success' },
  fix: { label: 'setup.needsOk', tone: 'warning' },
  check: { label: 'setup.checkOnce', tone: 'info' },
  unsupported: { label: 'setup.notNeeded', tone: 'neutral' },
};

export default function AlarmSetupScreen() {
  const shared = useColors();
  const theme = useRoleTheme();
  const t = useT();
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
      showToast(t('setup.openFailed'), t('setup.openFailedBody'), 'danger');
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
      header={<AppHeader title={t('setup.title')} subtitle={t('setup.subtitle')} />}
      footer={
        <>
          <Button label={requiredMissing ? t('setup.continueAnyway') : t('common.done')} variant={requiredMissing ? 'secondary' : 'primary'} onPress={() => void finish()} />
          {requiredMissing ? (
            <Text variant="caption" color={shared.warningText} align="center">
              {t('setup.warning')}
            </Text>
          ) : null}
        </>
      }
    >
      <Text color={shared.textSecondary}>{t('setup.intro')}</Text>

      {!items && !failed ? <ActivityIndicator color={theme.accent} style={styles.loading} /> : null}
      {failed ? (
        <Card>
          <Text>{t('setup.checkFailed')}</Text>
          <Button label={t('common.tryAgain')} variant="secondary" onPress={refresh} />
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
                <Badge label={t(badge.label)} tone={badge.tone} />
              </View>
              {item.status === 'fix' || item.status === 'check' ? (
                <Button label={t('setup.fix')} size="sm" fullWidth={false} onPress={() => void fix(item)} />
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
