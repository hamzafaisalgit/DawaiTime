import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';

import { AppHeader, Button, Card, EmptyState, Icon, Screen, Text } from '@/components';
import { PersonFormModal } from '@/components/PersonFormModal';
import { CARE_RECIPIENTS_KEY, useCareRecipients } from '@/hooks/useCareRecipients';
import { addCareRecipient } from '@/services/careRecipients';
import { useAuthStore } from '@/stores/authStore';
import { spacing, useRoleTheme } from '@/theme';

export default function CareSetupScreen() {
  const theme = useRoleTheme();
  const queryClient = useQueryClient();
  const profileId = useAuthStore((s) => s.profile?.id);
  const { recipients } = useCareRecipients();
  const [adding, setAdding] = useState(false);
  const hasSomeone = recipients.length > 0;

  // Android back can't skip this step until at least one person is added.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => !hasSomeone);
    return () => subscription.remove();
  }, [hasSomeone]);

  const add = async (name: string, relation: string) => {
    if (!profileId) throw new Error('Please sign in again.');
    await addCareRecipient(profileId, name, relation);
    await queryClient.invalidateQueries({ queryKey: CARE_RECIPIENTS_KEY });
  };

  const done = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  return (
    <Screen
      header={<AppHeader title="Who do you care for?" back={false} />}
      footer={<Button label="Continue" onPress={done} disabled={!hasSomeone} />}
    >
      <Text color={theme.colors.textSecondary}>
        Add the people whose medicines you look after. When you scan a prescription, you choose who
        it is for, and their alarms say their name.
      </Text>

      {hasSomeone ? (
        recipients.map((person) => (
          <Card key={person.id}>
            <View style={styles.row}>
              <View style={[styles.avatar, { backgroundColor: theme.accentSoft }]}>
                <Icon name="user" size={20} color={theme.accent} />
              </View>
              <View style={styles.flex}>
                <Text variant="bodyStrong">{person.name}</Text>
                {person.relation ? (
                  <Text variant="caption" color={theme.colors.textSecondary}>
                    {person.relation}
                  </Text>
                ) : null}
              </View>
            </View>
          </Card>
        ))
      ) : (
        <Card>
          <EmptyState icon="users" title="No one added yet" message='For example "Abu", Father.' />
        </Card>
      )}

      <Button
        label={hasSomeone ? 'Add another person' : 'Add a person'}
        icon="user-plus"
        variant={hasSomeone ? 'secondary' : 'primary'}
        onPress={() => setAdding(true)}
      />

      <PersonFormModal
        visible={adding}
        title="Add a person"
        submitLabel="Add"
        onClose={() => setAdding(false)}
        onSubmit={add}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
});
