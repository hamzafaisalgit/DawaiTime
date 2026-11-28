import { StyleSheet, View } from 'react-native';

import { Button, EmptyState, Screen } from '@/components';
import { useAuthStore } from '@/stores/authStore';
import { spacing } from '@/theme';

export default function AdminNoticeScreen() {
  const signOut = useAuthStore((s) => s.signOut);

  return (
    <Screen scroll={false}>
      <View style={styles.center}>
        <EmptyState
          icon="monitor"
          title="Please use the admin website"
          message="Admin accounts review pharmacies on the DawaiTime admin website. The mobile app is for patients, caregivers and pharmacies."
        />
      </View>
      <Button label="Sign out" variant="secondary" onPress={() => void signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', paddingBottom: spacing.xxl },
});
