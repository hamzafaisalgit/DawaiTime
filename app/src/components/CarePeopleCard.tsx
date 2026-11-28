import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { CARE_RECIPIENTS_KEY, useCareRecipients } from '@/hooks/useCareRecipients';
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
      if (!profileId) throw new Error('Please sign in again.');
      await addCareRecipient(profileId, name, relation);
    } else if (editing) {
      await updateCareRecipient(editing.id, name, relation);
    }
    await refresh();
  };

  const confirmRemove = (person: CareRecipient) => {
    Alert.alert(
      `Remove ${person.name}?`,
      `${person.name}'s prescriptions and alarms stay in your list, just without a name on them.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            removeCareRecipient(person.id)
              .then(refresh)
              .catch((error: unknown) => Alert.alert('Could not remove', errorMessage(error)));
          },
        },
      ],
    );
  };

  return (
    <Card>
      <Text variant="heading">People I care for</Text>
      {recipients.length === 0 ? (
        <Text variant="caption" color={colors.textSecondary}>
          No one added yet.
        </Text>
      ) : null}
      {recipients.map((person) => (
        <View key={person.id} style={styles.row}>
          <View style={styles.flex}>
            <Text variant="bodyStrong">{person.name}</Text>
            {person.relation ? (
              <Text variant="caption" color={colors.textSecondary}>
                {person.relation}
              </Text>
            ) : null}
          </View>
          <IconButton
            icon="edit-2"
            accessibilityLabel={`Rename ${person.name}`}
            onPress={() => setEditing(person)}
            size={20}
          />
          <IconButton
            icon="trash-2"
            accessibilityLabel={`Remove ${person.name}`}
            onPress={() => confirmRemove(person)}
            color={colors.danger}
            size={20}
          />
        </View>
      ))}
      <Button label="Add a person" icon="user-plus" variant="secondary" onPress={() => setEditing('new')} />
      <PersonFormModal
        visible={editing !== null}
        title={editing === 'new' ? 'Add a person' : 'Edit person'}
        initialName={editing && editing !== 'new' ? editing.name : ''}
        initialRelation={editing && editing !== 'new' ? editing.relation : ''}
        submitLabel={editing === 'new' ? 'Add' : 'Save'}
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
