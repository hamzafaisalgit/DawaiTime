import { StyleSheet, View } from 'react-native';

import { useT, type TranslationKey } from '@/i18n';
import { spacing } from '@/theme';
import type { DoseSlot } from '@/types/models';

import { Chip } from './Chip';

const SLOTS: readonly { slot: DoseSlot; labelKey: TranslationKey }[] = [
  { slot: 'morning', labelKey: 'slot.morning' },
  { slot: 'noon', labelKey: 'slot.noon' },
  { slot: 'night', labelKey: 'slot.night' },
];

const MAX_PER_SLOT = 3;

type Doses = Record<DoseSlot, number>;

interface MedicineDoseChipsProps extends Doses {
  onChange?: (slot: DoseSlot, value: number) => void;
}

function formatCount(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

// Tapping a chip cycles 0 -> 1 -> 2 -> 3 -> 0, which covers almost every prescription.
export function MedicineDoseChips({ morning, noon, night, onChange }: MedicineDoseChipsProps) {
  const doses: Doses = { morning, noon, night };
  const t = useT();

  return (
    <View style={styles.row}>
      {SLOTS.map(({ slot, labelKey }) => {
        const label = t(labelKey);
        const value = doses[slot];
        const next = value >= MAX_PER_SLOT ? 0 : Math.floor(value) + 1;
        return (
          <Chip
            key={slot}
            label={value > 0 ? `${label} ${formatCount(value)}` : label}
            selected={value > 0}
            onPress={onChange ? () => onChange(slot, next) : undefined}
            accessibilityLabel={t('slot.doseA11y', { label, count: formatCount(value) })}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
