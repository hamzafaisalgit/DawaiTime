import AsyncStorage from '@react-native-async-storage/async-storage';
import notifee, { AndroidNotificationSetting, AuthorizationStatus } from '@notifee/react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Linking, Platform } from 'react-native';

import { translate } from '@/i18n/translate';

export type PermissionKey =
  | 'notifications'
  | 'exactAlarms'
  | 'battery'
  | 'oemPower'
  | 'fullScreen'
  | 'xiaomi';
export type PermissionStatus = 'ok' | 'fix' | 'check' | 'unsupported';

export interface PermissionItem {
  key: PermissionKey;
  title: string;
  reason: string;
  status: PermissionStatus;
  required: boolean;
}

export const SETUP_DONE_KEY = 'alarm-setup-done:v1';
// Settings Android can't report back to apps; we remember that the user has visited them.
const VISITED_KEYS: Partial<Record<PermissionKey, string>> = {
  fullScreen: 'alarm-fullscreen-checked:v1',
  oemPower: 'alarm-oem-power-checked:v1',
  xiaomi: 'alarm-xiaomi-checked:v1',
};

const packageName = Constants.expoConfig?.android?.package ?? 'com.dawaiyaad.app';

async function safeGet(key: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}

async function visited(key: PermissionKey): Promise<boolean> {
  const storageKey = VISITED_KEYS[key];
  return storageKey ? (await safeGet(storageKey)) === '1' : false;
}

async function markVisited(key: PermissionKey): Promise<void> {
  const storageKey = VISITED_KEYS[key];
  if (storageKey) await AsyncStorage.setItem(storageKey, '1').catch(() => undefined);
}

export async function isSetupDone(): Promise<boolean> {
  return (await safeGet(SETUP_DONE_KEY)) === '1';
}

export async function markSetupDone(): Promise<void> {
  await AsyncStorage.setItem(SETUP_DONE_KEY, '1').catch(() => undefined);
}

export function isXiaomiFamily(): boolean {
  const names = [Device.manufacturer, Device.brand].map((n) => (n ?? '').toLowerCase());
  return names.some((n) => ['xiaomi', 'redmi', 'poco'].includes(n));
}

export async function checkAlarmPermissions(): Promise<PermissionItem[]> {
  const settings = await notifee.getNotificationSettings();
  const batteryOptimised = await notifee.isBatteryOptimizationEnabled().catch(() => false);
  const power = await notifee.getPowerManagerInfo().catch(() => null);
  const android14 = Platform.OS === 'android' && Number(Platform.Version) >= 34;
  const xiaomi = isXiaomiFamily();

  const items: PermissionItem[] = [
    {
      key: 'notifications',
      title: translate('perm.notifications'),
      reason: translate('perm.notificationsWhy'),
      status: settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ? 'ok' : 'fix',
      required: true,
    },
    {
      key: 'exactAlarms',
      title: translate('perm.exact'),
      reason: translate('perm.exactWhy'),
      status:
        settings.android.alarm === AndroidNotificationSetting.DISABLED
          ? 'fix'
          : settings.android.alarm === AndroidNotificationSetting.NOT_SUPPORTED
            ? 'unsupported'
            : 'ok',
      required: true,
    },
    {
      key: 'battery',
      title: translate('perm.battery'),
      reason: translate('perm.batteryWhy'),
      status: batteryOptimised ? 'fix' : 'ok',
      required: false,
    },
  ];

  // Only phones whose maker adds its own background limits report a settings screen here.
  if (power?.activity) {
    items.push({
      key: 'oemPower',
      title: translate('perm.power', { maker: power.manufacturer ?? translate('perm.phone') }),
      reason: translate('perm.powerWhy'),
      status: (await visited('oemPower')) ? 'ok' : 'check',
      required: false,
    });
  }

  items.push({
    key: 'fullScreen',
    title: translate('perm.fullScreen'),
    reason: android14 ? translate('perm.fullScreenWhy14') : translate('perm.fullScreenWhyOld'),
    status: android14 ? ((await visited('fullScreen')) ? 'ok' : 'check') : 'unsupported',
    required: false,
  });

  if (xiaomi) {
    items.push({
      key: 'xiaomi',
      title: translate('perm.xiaomi'),
      reason: translate('perm.xiaomiWhy'),
      status: (await visited('xiaomi')) ? 'ok' : 'check',
      required: false,
    });
  }

  return items;
}

export async function missingRequiredPermission(): Promise<boolean> {
  try {
    const items = await checkAlarmPermissions();
    return items.some((item) => item.required && item.status === 'fix');
  } catch {
    return false;
  }
}

async function sendIntentOrAppSettings(
  action: string,
  extras: { key: string; value: string }[] = [],
): Promise<void> {
  try {
    await Linking.sendIntent(action, extras);
  } catch {
    await Linking.openSettings();
  }
}

export async function fixPermission(key: PermissionKey): Promise<void> {
  await markVisited(key);
  switch (key) {
    case 'notifications': {
      const settings = await notifee.requestPermission();
      if (settings.authorizationStatus !== AuthorizationStatus.AUTHORIZED) {
        await notifee.openNotificationSettings();
      }
      return;
    }
    case 'exactAlarms':
      await notifee.openAlarmPermissionSettings();
      return;
    case 'battery':
      await notifee.openBatteryOptimizationSettings();
      return;
    case 'oemPower':
      await notifee.openPowerManagerSettings();
      return;
    case 'fullScreen':
      // Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT. React Native can't attach the
      // "package:" data, so Android opens the full-screen list; the app is in it.
      await sendIntentOrAppSettings('android.settings.MANAGE_APP_USE_FULL_SCREEN_INTENT', [
        { key: 'android.provider.extra.APP_PACKAGE', value: packageName },
      ]);
      return;
    case 'xiaomi':
      // MIUI / HyperOS "Other permissions" screen for this app; falls back to app info.
      await sendIntentOrAppSettings('miui.intent.action.APP_PERM_EDITOR', [
        { key: 'extra_pkgname', value: packageName },
      ]);
      return;
  }
}
