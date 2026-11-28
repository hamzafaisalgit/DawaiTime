import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { computeTotal, suggestMedicines, type ItemPatch } from '@/services/prescriptions';
import { spacing, useColors, useThemedStyles, type RoleTheme } from '@/theme';
import type { DoseSlot, MealTiming, PrescriptionItem } from '@/types/models';

import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Chip } from './Chip';
import { IconButton } from './IconButton';
import { Stepper } from './Stepper';
import { Text } from './Text';
import { TextField } from './TextField';
import { Toggle } from './Toggle';

export const LOW_CONFIDENCE = 0.7;

const DOSE_OPTIONS = [0, 0.5, 1, 2] as const;

const SLOTS: readonly { slot: DoseSlot; label: string }[] = [
  { slot: 'morning', label: 'Morning' },
  { slot: 'noon', label: 'Noon' },
  { slot: 'night', label: 'Night' },
];

const TIMINGS: readonly { value: MealTiming; label: string }[] = [
  { value: 'before_meal', label: 'Before meal' },
  { value: 'after_meal', label: 'After meal' },
  { value: 'with_meal', label: 'With meal' },
  { value: 'empty_stomach', label: 'Empty stomach' },
  { value: 'bedtime', label: 'Bedtime' },
  { value: 'any', label: 'Any time' },
];

function formatDose(value: number): string {
  return value === 0.5 ? '½' : String(value);
}

interface MedicineCardProps {
  item: PrescriptionItem;
  index: number;
  onChange: (patch: ItemPatch) => void;
  onDelete: () => void;
}

export function MedicineCard({ item, index, onChange, onDelete }: MedicineCardProps) {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  // Quantity follows the dose and duration until the user types their own number.
  const [qtyEdited, setQtyEdited] = useState(
    () => item.total_qty !== null && item.total_qty !== computeTotal(item),
  );
  const unsure = (item.confidence ?? 1) < LOW_CONFIDENCE;

  const query = useDebouncedValue(
    [item.medicine_name.trim(), item.strength?.trim() ?? ''].filter(Boolean).join(' '),
    450,
  );
  const suggestions = useQuery({
    queryKey: ['medicine-match', query],
    queryFn: () => suggestMedicines(query),
    enabled: item.medicine_name.trim().length >= 3,
    staleTime: 10 * 60_000,
  });
  const exact = suggestions.data?.some(
    (s) =>
      s.name.toLowerCase() === item.medicine_name.trim().toLowerCase() &&
      (!item.strength || s.strength.toLowerCase() === item.strength.trim().toLowerCase()),
  );
  const chips = exact ? [] : (suggestions.data ?? []).filter((s) => s.score >= 0.3).slice(0, 3);

  const withTotal = (patch: ItemPatch): ItemPatch => {
    if (qtyEdited) return patch;
    return { ...patch, total_qty: computeTotal({ ...item, ...patch }) };
  };

  const confirmDelete = () => {
    Alert.alert('Remove medicine?', item.medicine_name || 'This medicine will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: onDelete },
    ]);
  };

  return (
    <Card style={unsure ? styles.unsure : undefined}>
      <View style={styles.header}>
        <Text variant="label" color={shared.textSecondary} style={styles.flex}>
          Medicine {index + 1}
        </Text>
        {unsure ? <Badge label="Not sure, please check" tone="warning" icon="alert-triangle" /> : null}
        <IconButton icon="trash-2" accessibilityLabel={`Remove medicine ${index + 1}`} onPress={confirmDelete} color={shared.danger} size={20} />
      </View>

      <TextField
        label="Name"
        value={item.medicine_name}
        onChangeText={(text) => onChange({ medicine_name: text })}
        placeholder="e.g. Augmentin"
        autoCapitalize="words"
      />
      {chips.length > 0 ? (
        <View style={styles.suggestions}>
          <Text variant="caption" color={shared.textSecondary}>
            Did you mean
          </Text>
          <View style={styles.chipRow}>
            {chips.map((s) => (
              <Chip
                key={s.id}
                label={`${s.name} ${s.strength}`.trim()}
                onPress={() =>
                  onChange(
                    withTotal({
                      medicine_name: s.name,
                      strength: s.strength || item.strength,
                      form: s.form,
                      confidence: 1,
                    }),
                  )
                }
              />
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.row}>
        <View style={styles.flex}>
          <TextField
            label="Strength"
            value={item.strength ?? ''}
            onChangeText={(text) => onChange({ strength: text })}
            placeholder="500mg"
            autoCapitalize="none"
          />
        </View>
        <View style={styles.flex}>
          <TextField
            label="Form"
            value={item.form ?? ''}
            onChangeText={(text) => onChange(withTotal({ form: text.toLowerCase() }))}
            placeholder="tablet"
            autoCapitalize="none"
          />
        </View>
      </View>

      <View style={styles.row}>
        {SLOTS.map(({ slot, label }) => (
          <Stepper
            key={slot}
            compact
            label={label}
            value={item[slot]}
            options={DOSE_OPTIONS}
            format={formatDose}
            onChange={(value) => onChange(withTotal({ [slot]: value }))}
          />
        ))}
      </View>

      <Text variant="caption" color={shared.textSecondary}>
        When to take
      </Text>
      <View style={styles.chipRow}>
        {TIMINGS.map((t) => (
          <Chip
            key={t.value}
            label={t.label}
            selected={item.timing === t.value}
            onPress={() => onChange({ timing: t.value })}
          />
        ))}
      </View>

      <View style={styles.row}>
        <Stepper
          compact
          label="Days"
          value={item.duration_days ?? 0}
          min={0}
          max={180}
          format={(v) => (v === 0 ? 'Not set' : `${v}`)}
          onChange={(value) => onChange(withTotal({ duration_days: value === 0 ? null : value }))}
        />
        <View style={styles.flex}>
          <TextField
            label="Total quantity"
            value={item.total_qty === null ? '' : String(item.total_qty)}
            onChangeText={(text) => {
              const digits = text.replace(/\D/g, '');
              setQtyEdited(digits !== '');
              onChange(
                digits === ''
                  ? { total_qty: computeTotal(item) }
                  : { total_qty: Number(digits) },
              );
            }}
            keyboardType="number-pad"
            placeholder="Auto"
          />
        </View>
      </View>

      <TextField
        label="Dose note"
        value={item.dose_note ?? ''}
        onChangeText={(text) => onChange({ dose_note: text || null })}
        placeholder="e.g. 5 ml, half tablet"
      />
      <Toggle
        label="Only when needed"
        description="For SOS medicines like pain or fever relief"
        value={item.as_needed}
        onValueChange={(value) => onChange(withTotal({ as_needed: value }))}
      />

      {unsure ? (
        <Button
          label="This looks right"
          icon="check"
          variant="secondary"
          size="sm"
          onPress={() => onChange({ confidence: 1 })}
        />
      ) : null}
    </Card>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    unsure: { borderColor: colors.caution, borderWidth: 2 },
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    flex: { flex: 1 },
    row: { flexDirection: 'row', gap: spacing.sm },
    suggestions: { gap: spacing.xs },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  });
