import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useT, type TranslationKey } from '@/i18n';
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

const SLOTS: readonly { slot: DoseSlot; label: TranslationKey }[] = [
  { slot: 'morning', label: 'slot.morning' },
  { slot: 'noon', label: 'slot.noon' },
  { slot: 'night', label: 'slot.night' },
];

const TIMINGS: readonly { value: MealTiming; label: TranslationKey }[] = [
  { value: 'before_meal', label: 'timing.before_meal' },
  { value: 'after_meal', label: 'timing.after_meal' },
  { value: 'with_meal', label: 'timing.with_meal' },
  { value: 'empty_stomach', label: 'timing.empty_stomach' },
  { value: 'bedtime', label: 'med.bedtime' },
  { value: 'any', label: 'timing.any' },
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
  const t = useT();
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
    Alert.alert(t('med.removeTitle'), item.medicine_name || t('med.removeBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.remove'), style: 'destructive', onPress: onDelete },
    ]);
  };

  return (
    <Card style={unsure ? styles.unsure : undefined}>
      <View style={styles.header}>
        <Text variant="label" color={shared.textSecondary} style={styles.flex}>
          {t('med.number', { n: index + 1 })}
        </Text>
        {unsure ? <Badge label={t('med.unsure')} tone="warning" icon="alert-triangle" /> : null}
        <IconButton icon="trash-2" accessibilityLabel={t('med.removeA11y', { n: index + 1 })} onPress={confirmDelete} color={shared.danger} size={20} />
      </View>

      <TextField
        label={t('person.name')}
        value={item.medicine_name}
        onChangeText={(text) => onChange({ medicine_name: text })}
        placeholder={t('med.namePlaceholder')}
        autoCapitalize="words"
      />
      {chips.length > 0 ? (
        <View style={styles.suggestions}>
          <Text variant="caption" color={shared.textSecondary}>
            {t('med.didYouMean')}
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
            label={t('med.strength')}
            value={item.strength ?? ''}
            onChangeText={(text) => onChange({ strength: text })}
            placeholder="500mg"
            autoCapitalize="none"
          />
        </View>
        <View style={styles.flex}>
          <TextField
            label={t('med.form')}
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
            label={t(label)}
            value={item[slot]}
            options={DOSE_OPTIONS}
            format={formatDose}
            onChange={(value) => onChange(withTotal({ [slot]: value }))}
          />
        ))}
      </View>

      <Text variant="caption" color={shared.textSecondary}>
        {t('med.when')}
      </Text>
      <View style={styles.chipRow}>
        {TIMINGS.map((timing) => (
          <Chip
            key={timing.value}
            label={t(timing.label)}
            selected={item.timing === timing.value}
            onPress={() => onChange({ timing: timing.value })}
          />
        ))}
      </View>

      <View style={styles.row}>
        <Stepper
          compact
          label={t('med.days')}
          value={item.duration_days ?? 0}
          min={0}
          max={180}
          format={(v) => (v === 0 ? t('med.notSet') : `${v}`)}
          onChange={(value) => onChange(withTotal({ duration_days: value === 0 ? null : value }))}
        />
        <View style={styles.flex}>
          <TextField
            label={t('med.total')}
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
            placeholder={t('med.auto')}
          />
        </View>
      </View>

      <TextField
        label={t('med.note')}
        value={item.dose_note ?? ''}
        onChangeText={(text) => onChange({ dose_note: text || null })}
        placeholder={t('med.notePlaceholder')}
      />
      <Toggle
        label={t('med.asNeeded')}
        description={t('med.asNeededHint')}
        value={item.as_needed}
        onValueChange={(value) => onChange(withTotal({ as_needed: value }))}
      />

      {unsure ? (
        <Button
          label={t('med.looksRight')}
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
