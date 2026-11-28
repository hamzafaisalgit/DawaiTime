import { StyleSheet, View } from 'react-native';

import { useT } from '@/i18n';
import { relationLabel } from '@/i18n/labels';
import type { CareRecipient } from '@/services/careRecipients';
import { fixedColors, spacing } from '@/theme';

import { Button } from './Button';
import { Chip } from './Chip';
import { Text } from './Text';

interface RecipientPickerProps {
  recipients: CareRecipient[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onBack: () => void;
  onContinue: () => void;
}

// Shown over the photo preview (always dark), so the text stays white in both modes.
export function RecipientPicker({
  recipients,
  selectedId,
  onSelect,
  onAdd,
  onBack,
  onContinue,
}: RecipientPickerProps) {
  const t = useT();
  return (
    <View style={styles.wrap}>
      <Text variant="heading" color={fixedColors.qrLight}>
        {t('recipient.question')}
      </Text>
      <View style={styles.chips}>
        {recipients.map((person) => (
          <Chip
            key={person.id}
            label={person.relation ? `${person.name} · ${relationLabel(person.relation, t)}` : person.name}
            selected={person.id === selectedId}
            onPress={() => onSelect(person.id)}
          />
        ))}
        <Chip label={t('care.addPerson')} icon="user-plus" onPress={onAdd} />
      </View>
      <View style={styles.buttons}>
        <Button label={t('common.back')} variant="secondary" fullWidth={false} style={styles.flex} onPress={onBack} />
        <Button
          label={t('common.continue')}
          icon="check"
          fullWidth={false}
          style={styles.flex}
          onPress={onContinue}
          disabled={!selectedId}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  buttons: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
});
