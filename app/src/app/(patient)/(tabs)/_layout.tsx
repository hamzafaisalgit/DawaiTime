import { router, Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScanTabButton } from '@/components/ScanTabButton';
import { tabIcon, tabScreenOptions } from '@/components/tabOptions';
import { useLanguage, useT } from '@/i18n';
import { fonts, useRoleTheme } from '@/theme';

export default function PatientTabsLayout() {
  const theme = useRoleTheme();
  const insets = useSafeAreaInsets();
  const t = useT();
  const urdu = useLanguage() === 'ur';
  const openScanner = () => router.push('/scan');
  const base = tabScreenOptions(theme, insets.bottom);
  // Nastaliq labels need more height than the English ones.
  const screenOptions = urdu
    ? {
        ...base,
        tabBarLabelStyle: { fontFamily: fonts.urdu, fontSize: 11, lineHeight: 20 },
        tabBarStyle: { ...base.tabBarStyle, height: base.tabBarStyle.height + 8 },
      }
    : base;

  return (
    <Tabs screenOptions={screenOptions}>
      <Tabs.Screen name="home" options={{ title: t('tabs.home'), tabBarIcon: tabIcon('home') }} />
      <Tabs.Screen
        name="prescriptions"
        options={{ title: t('tabs.prescriptions'), tabBarIcon: tabIcon('file-text') }}
      />
      <Tabs.Screen
        name="new-scan"
        options={{
          title: t('tabs.scan'),
          tabBarButton: () => <ScanTabButton onPress={openScanner} />,
        }}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            openScanner();
          },
        }}
      />
      <Tabs.Screen name="alarms" options={{ title: t('tabs.alarms'), tabBarIcon: tabIcon('bell') }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: tabIcon('user') }} />
    </Tabs>
  );
}
