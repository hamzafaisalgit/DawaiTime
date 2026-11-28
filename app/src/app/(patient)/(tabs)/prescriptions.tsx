import { router } from 'expo-router';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader, EmptyState, PrescriptionCard } from '@/components';
import { usePrescriptionActions } from '@/components/PrescriptionActions';
import { useCareRecipients } from '@/hooks/useCareRecipients';
import { usePrescriptionList } from '@/hooks/usePrescriptionList';
import { useT } from '@/i18n';
import { errorMessage } from '@/lib/errors';
import { routeForStatus } from '@/services/prescriptions';
import { spacing, useRoleTheme } from '@/theme';

export default function PrescriptionsScreen() {
  const theme = useRoleTheme();
  const t = useT();
  const { list, photos } = usePrescriptionList();
  const { isCaregiver } = useCareRecipients();
  const actions = usePrescriptionActions();
  const data = list.data ?? [];

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.background }]} edges={['top']}>
      <AppHeader title={t('tabs.prescriptions')} back={false} />
      <FlatList
        data={data}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
            colors={[theme.accent]}
          />
        }
        renderItem={({ item }) => (
          <PrescriptionCard
            prescription={item}
            photoUrl={item.image_path ? photos[item.image_path] : undefined}
            onPress={() => router.push(routeForStatus(item.status, item.id))}
            onLongPress={() => void actions.open(item.id)}
            showPerson={isCaregiver}
          />
        )}
        ListEmptyComponent={
          list.isPending ? (
            <ActivityIndicator style={styles.loading} color={theme.accent} />
          ) : list.isError ? (
            <EmptyState
              icon="wifi-off"
              title={t('rxList.loadFailed')}
              message={errorMessage(list.error)}
              actionLabel={t('common.tryAgain')}
              onAction={() => void list.refetch()}
            />
          ) : (
            <EmptyState
              icon="file-text"
              title={t('rxList.empty')}
              message={t('rxList.emptyBody')}
              actionLabel={t('home.firstTitle')}
              onAction={() => router.push('/scan')}
            />
          )
        }
      />
      {actions.sheet}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md, flexGrow: 1 },
  loading: { marginTop: spacing.xxxl },
});
