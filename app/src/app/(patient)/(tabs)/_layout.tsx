import { router, Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScanTabButton } from '@/components/ScanTabButton';
import { tabIcon, tabScreenOptions } from '@/components/tabOptions';
import { useRoleTheme } from '@/theme';

export default function PatientTabsLayout() {
  const theme = useRoleTheme();
  const insets = useSafeAreaInsets();
  const openScanner = () => router.push('/scan');

  return (
    <Tabs screenOptions={tabScreenOptions(theme, insets.bottom)}>
      <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: tabIcon('home') }} />
      <Tabs.Screen
        name="prescriptions"
        options={{ title: 'Prescriptions', tabBarIcon: tabIcon('file-text') }}
      />
      <Tabs.Screen
        name="new-scan"
        options={{
          title: 'Scan',
          tabBarButton: () => <ScanTabButton onPress={openScanner} />,
        }}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            openScanner();
          },
        }}
      />
      <Tabs.Screen name="alarms" options={{ title: 'Alarms', tabBarIcon: tabIcon('bell') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: tabIcon('user') }} />
    </Tabs>
  );
}
