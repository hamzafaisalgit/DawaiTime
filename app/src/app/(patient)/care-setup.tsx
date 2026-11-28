import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';

import { AppHeader, Button, Card, EmptyState, Icon, Screen, Text } from '@/components';
import { PersonFormModal } from '@/components/PersonFormModal';
import { CARE_RECIPIENTS_KEY, useCareRecipients } from '@/hooks/useCareRecipients';
import { useT } from '@/i18n';
import { relationLabel } from '@/i18n/labels';
import { addCareRecipient } from '@/services/careRecipients';
import { useAuthStore } from '@/stores/authStore';
import { spacing, useRoleTheme } from '@/theme';

export default function CareSetupScreen() {
  const theme = useRoleTheme();
  const t = useT();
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
    if (!profileId) throw new Error(t('errors.signInAgain'));
    await addCareRecipient(profileId, name, relation);
    await queryClient.invalidateQueries({ queryKey: CARE_RECIPIENTS_KEY });
  };

  const done = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  return (
    <Screen
      header={<AppHeader title={t('care.title')} back={false} />}
      footer={<Button label={t('common.continue')} onPress={done} disabled={!hasSomeone} />}
    >
      <Text color={theme.colors.textSecondary}>{t('care.intro')}</Text>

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
                    {relationLabel(person.relation, t)}
                  </Text>
                ) : null}
              </View>
            </View>
          </Card>
        ))
      ) : (
        <Card>
          <EmptyState icon="users" title={t('care.noOne')} message={t('care.example')} />
        </Card>
      )}

      <Button
        label={hasSomeone ? t('care.addAnother') : t('care.addPerson')}
        icon="user-plus"
        variant={hasSomeone ? 'secondary' : 'primary'}
        onPress={() => setAdding(true)}
      />

      <PersonFormModal
        visible={adding}
        title={t('care.addPerson')}
        submitLabel={t('common.add')}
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
