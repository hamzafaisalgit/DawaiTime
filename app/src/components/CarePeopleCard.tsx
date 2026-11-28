import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { CARE_RECIPIENTS_KEY, useCareRecipients } from '@/hooks/useCareRecipients';
import { useT } from '@/i18n';
import { relationLabel } from '@/i18n/labels';
import { errorMessage } from '@/lib/errors';
import { rescheduleAll } from '@/services/alarms';
import {
  addCareRecipient,
  removeCareRecipient,
  updateCareRecipient,
  type CareRecipient,
} from '@/services/careRecipients';
import { useAuthStore } from '@/stores/authStore';
import { spacing, useColors } from '@/theme';

import { Button } from './Button';
import { Card } from './Card';
import { IconButton } from './IconButton';
import { PersonFormModal } from './PersonFormModal';
import { Text } from './Text';

export function CarePeopleCard() {
  const colors = useColors();
  const t = useT();
  const queryClient = useQueryClient();
  const profileId = useAuthStore((s) => s.profile?.id);
  const { recipients } = useCareRecipients();
  const [editing, setEditing] = useState<CareRecipient | 'new' | null>(null);

  // Names show on prescriptions, Home and alarm titles, so refresh all of them.
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: CARE_RECIPIENTS_KEY });
    void queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
    void queryClient.invalidateQueries({ queryKey: ['doses'] });
    void queryClient.invalidateQueries({ queryKey: ['schedule'] });
    void rescheduleAll().catch(() => undefined);
  };

  const save = async (name: string, relation: string) => {
    if (editing === 'new') {
      if (!profileId) throw new Error(t('errors.signInAgain'));
      await addCareRecipient(profileId, name, relation);
    } else if (editing) {
      await updateCareRecipient(editing.id, name, relation);
    }
    await refresh();
  };

  const confirmRemove = (person: CareRecipient) => {
    Alert.alert(
      t('carePeople.removeTitle', { name: person.name }),
      t('carePeople.removeBody', { name: person.name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.remove'),
          style: 'destructive',
          onPress: () => {
            removeCareRecipient(person.id)
              .then(refresh)
              .catch((error: unknown) => Alert.alert(t('carePeople.removeFailed'), errorMessage(error)));
          },
        },
      ],
    );
  };

  return (
    <Card>
      <Text variant="heading">{t('carePeople.title')}</Text>
      {recipients.length === 0 ? (
        <Text variant="caption" color={colors.textSecondary}>
          {t('carePeople.none')}
        </Text>
      ) : null}
      {recipients.map((person) => (
        <View key={person.id} style={styles.row}>
          <View style={styles.flex}>
            <Text variant="bodyStrong">{person.name}</Text>
            {person.relation ? (
              <Text variant="caption" color={colors.textSecondary}>
                {relationLabel(person.relation, t)}
              </Text>
            ) : null}
          </View>
          <IconButton
            icon="edit-2"
            accessibilityLabel={t('carePeople.rename', { name: person.name })}
            onPress={() => setEditing(person)}
            size={20}
          />
          <IconButton
            icon="trash-2"
            accessibilityLabel={t('carePeople.removeA11y', { name: person.name })}
            onPress={() => confirmRemove(person)}
            color={colors.danger}
            size={20}
          />
        </View>
      ))}
      <Button label={t('care.addPerson')} icon="user-plus" variant="secondary" onPress={() => setEditing('new')} />
      <PersonFormModal
        visible={editing !== null}
        title={editing === 'new' ? t('care.addPerson') : t('carePeople.edit')}
        initialName={editing && editing !== 'new' ? editing.name : ''}
        initialRelation={editing && editing !== 'new' ? editing.relation : ''}
        submitLabel={editing === 'new' ? t('common.add') : t('common.save')}
        onClose={() => setEditing(null)}
        onSubmit={save}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 48 },
  flex: { flex: 1, gap: 2 },
});
