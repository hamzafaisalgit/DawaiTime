import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/i18n';
import { relationLabel } from '@/i18n/labels';
import { errorMessage } from '@/lib/errors';
import { RELATIONS } from '@/services/careRecipients';
import { radii, spacing, useThemedStyles, type RoleTheme } from '@/theme';

import { Button } from './Button';
import { Chip } from './Chip';
import { Text } from './Text';
import { TextField } from './TextField';

interface PersonFormModalProps {
  visible: boolean;
  title: string;
  initialName?: string;
  initialRelation?: string;
  submitLabel?: string;
  onClose: () => void;
  onSubmit: (name: string, relation: string) => Promise<void>;
}

export function PersonFormModal(props: PersonFormModalProps) {
  // Remount the form each time it opens so it starts from the given values.
  return props.visible ? <PersonForm {...props} /> : null;
}

function PersonForm({
  title,
  initialName = '',
  initialRelation = '',
  submitLabel,
  onClose,
  onSubmit,
}: PersonFormModalProps) {
  const styles = useThemedStyles(makeStyles);
  const t = useT();
  const [name, setName] = useState(initialName);
  const [relation, setRelation] = useState(initialRelation);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!name.trim()) {
      setError(t('person.nameRequired'));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSubmit(name, relation);
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('common.close')} />
        <View style={styles.card}>
          <Text variant="heading">{title}</Text>
          <TextField
            label={t('person.name')}
            value={name}
            onChangeText={setName}
            error={error}
            placeholder="Abu"
            autoCapitalize="words"
            maxLength={60}
            autoFocus
          />
          <Text variant="label" style={styles.label}>
            {t('person.relation')}
          </Text>
          <View style={styles.chips}>
            {RELATIONS.map((option) => (
              <Chip
                key={option}
                label={relationLabel(option, t)}
                selected={relation === option}
                onPress={() => setRelation(relation === option ? '' : option)}
              />
            ))}
          </View>
          <View style={styles.buttons}>
            <Button label={t('common.cancel')} variant="ghost" fullWidth={false} onPress={onClose} style={styles.flex} />
            <Button
              label={submitLabel ?? t('common.save')}
              fullWidth={false}
              onPress={() => void save()}
              loading={saving}
              style={styles.flex}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: 'center',
      padding: spacing.lg,
      backgroundColor: colors.overlay,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radii.card,
      padding: spacing.lg,
      gap: spacing.md,
    },
    label: { color: colors.textSecondary },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    buttons: { flexDirection: 'row', gap: spacing.md },
    flex: { flex: 1 },
  });
