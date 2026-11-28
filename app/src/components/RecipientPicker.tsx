import { StyleSheet, View } from 'react-native';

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
  return (
    <View style={styles.wrap}>
      <Text variant="heading" color={fixedColors.qrLight}>
        Who is this prescription for?
      </Text>
      <View style={styles.chips}>
        {recipients.map((person) => (
          <Chip
            key={person.id}
            label={person.relation ? `${person.name} · ${person.relation}` : person.name}
            selected={person.id === selectedId}
            onPress={() => onSelect(person.id)}
          />
        ))}
        <Chip label="Add a person" icon="user-plus" onPress={onAdd} />
      </View>
      <View style={styles.buttons}>
        <Button label="Back" variant="secondary" fullWidth={false} style={styles.flex} onPress={onBack} />
        <Button
          label="Continue"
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
