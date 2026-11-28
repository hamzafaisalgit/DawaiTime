/// <reference types="node" />
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { ConfigContext, ExpoConfig } from 'expo/config';

// Notifee ships its core Android library as a local Maven repo inside the npm package.
// An absolute file URL works for every Gradle subproject, wherever node_modules ends up.
const notifeeMavenRepo = pathToFileURL(
  path.join(path.dirname(require.resolve('@notifee/react-native/package.json')), 'android', 'libs'),
).href;

// Which voice clips exist in assets/audio decides the alarm sound (read at runtime via extra).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const withAlarmSupport = require('./plugins/withAlarmSupport') as {
  findClips: (projectRoot: string) => { clip: string }[];
};
const alarmClips = withAlarmSupport.findClips(__dirname).map((c) => c.clip);

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'DawaiTime',
  slug: 'dawaiyaad',
  owner: 'hamzafaisal.expo',
  scheme: 'dawaiyaad',
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  platforms: ['android'],
  icon: './assets/images/icon.png',
  android: {
    package: 'com.dawaiyaad.app',
    versionCode: 1,
    adaptiveIcon: {
      backgroundColor: '#1E6B50',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    permissions: [
      'android.permission.CAMERA',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_COARSE_LOCATION',
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.SCHEDULE_EXACT_ALARM',
      // Granted automatically on Android 13+ for alarm-style apps, so dose alarms stay exact.
      'android.permission.USE_EXACT_ALARM',
      'android.permission.USE_FULL_SCREEN_INTENT',
      'android.permission.WAKE_LOCK',
      'android.permission.RECEIVE_BOOT_COMPLETED',
      'android.permission.VIBRATE',
    ],
    blockedPermissions: ['android.permission.RECORD_AUDIO'],
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    'expo-router',
    'expo-dev-client',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#F5F6F3',
        image: './assets/images/splash-icon.png',
        imageWidth: 140,
      },
    ],
    [
      'expo-camera',
      {
        cameraPermission:
          'DawaiTime uses the camera to photograph your prescription and to scan pickup QR codes.',
        microphonePermission: false,
        recordAudioAndroid: false,
        barcodeScannerEnabled: true,
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'DawaiTime needs your photos so you can choose a prescription picture.',
        cameraPermission: 'DawaiTime uses the camera to photograph your prescription.',
        microphonePermission: false,
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'DawaiTime uses your location to show pharmacies near you and to pin your shop on the map.',
        locationAlwaysAndWhenInUsePermission: false,
        locationAlwaysPermission: false,
        isAndroidBackgroundLocationEnabled: false,
        isAndroidForegroundServiceEnabled: false,
      },
    ],
    'expo-font',
    [
      'expo-audio',
      {
        microphonePermission: false,
        recordAudioAndroid: false,
        enableBackgroundPlayback: true,
      },
    ],
    [
      'expo-build-properties',
      {
        android: {
          extraMavenRepos: [notifeeMavenRepo],
          // R8 minification and resource shrinking stay off: the alarm clips in res/raw are only
          // referenced by name from JS, so the shrinker would strip them, and release-only R8
          // issues crash at launch. The preview APK is still arm64-only (see eas.json).
          enableMinifyInReleaseBuilds: false,
          enableShrinkResourcesInReleaseBuilds: false,
        },
      },
    ],
    './plugins/withAlarmSupport',
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    ...config.extra,
    eas: { projectId: '651234ab-b155-4474-a807-d34357e4f5af' },
    alarmClips,
  },
});
