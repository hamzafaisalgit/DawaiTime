import { StyleSheet, View } from 'react-native';

import { formatRupees } from '@/lib/format';
import { spacing, useColors, useThemedStyles, type RoleTheme } from '@/theme';
import type {
  Availability,
  CorrectableField,
  Corrections,
  MealTiming,
  PrescriptionItem,
} from '@/types/models';

import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { SegmentedControl } from './SegmentedControl';
import { Stepper } from './Stepper';
import { Text } from './Text';
import { TextField } from './TextField';
import { Toggle } from './Toggle';

export interface EditableFields {
  medicine_name: string;
  strength: string;
  morning: number;
  noon: number;
  night: number;
  duration_days: number | null;
}

export interface LineState {
  confirmed: boolean;
  editing: boolean;
  edits: EditableFields;
  availability: Availability;
  substitute: string;
  price: string;
}

const TIMING_LABEL: Record<MealTiming, string> = {
  before_meal: 'Before meal',
  after_meal: 'After meal',
  with_meal: 'With meal',
  empty_stomach: 'Empty stomach',
  bedtime: 'Bedtime',
  any: 'Any time',
};

const DOSE_OPTIONS = [0, 0.5, 1, 1.5, 2, 3] as const;
const UNCLEAR = 0.7;

export function fieldsOf(item: PrescriptionItem): EditableFields {
  return {
    medicine_name: item.medicine_name,
    strength: item.strength ?? '',
    morning: Number(item.morning),
    noon: Number(item.noon),
    night: Number(item.night),
    duration_days: item.duration_days,
  };
}

// { field: { from, to } } for every field the pharmacist changed.
export function correctionsFor(item: PrescriptionItem, edits: EditableFields): Corrections | null {
  const original = fieldsOf(item);
  const out: Corrections = {};
  const fields: CorrectableField[] = ['medicine_name', 'strength', 'morning', 'noon', 'night', 'duration_days'];
  for (const field of fields) {
    const key = field as keyof EditableFields;
    const from = original[key];
    const to = edits[key];
    const same =
      typeof from === 'string' || typeof to === 'string'
        ? String(from ?? '').trim() === String(to ?? '').trim()
        : from === to;
    if (!same) {
      out[field] = {
        from: typeof from === 'string' ? from.trim() || null : from,
        to: typeof to === 'string' ? to.trim() || null : to,
      };
    }
  }
  return Object.keys(out).length > 0 ? out : null;
}

function dose(value: number): string {
  return value === 0.5 ? '½' : value === 1.5 ? '1½' : String(value);
}

interface VerifyLineCardProps {
  item: PrescriptionItem;
  index: number;
  state: LineState;
  onChange: (next: Partial<LineState>) => void;
}

export function VerifyLineCard({ item, index, state, onChange }: VerifyLineCardProps) {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const unclear = (item.confidence ?? 1) < UNCLEAR && !state.confirmed;
  const changed = correctionsFor(item, state.edits) !== null;
  const e = state.edits;
  const setEdit = (patch: Partial<EditableFields>) => onChange({ edits: { ...e, ...patch } });

  return (
    <Card style={unclear ? styles.unclear : state.confirmed ? styles.confirmed : undefined}>
      <View style={styles.header}>
        <Text variant="label" color={shared.textSecondary} style={styles.flex}>
          Line {index + 1}
        </Text>
        {unclear ? <Badge label="Unclear, check photo" tone="warning" icon="alert-triangle" /> : null}
        {changed ? <Badge label="Corrected" tone="info" icon="edit-2" /> : null}
      </View>

      <Text variant="heading">
        {e.medicine_name || 'Unnamed medicine'} {e.strength}
      </Text>
      <Text color={shared.textSecondary}>
        {dose(e.morning)} + {dose(e.noon)} + {dose(e.night)} · {TIMING_LABEL[item.timing]}
        {e.duration_days ? ` · ${e.duration_days} days` : ''}
        {item.total_qty ? ` · total ${item.total_qty}` : ''}
        {item.as_needed ? ' · when needed' : ''}
      </Text>
      {item.dose_note ? (
        <Text variant="caption" color={shared.textSecondary}>
          Note: {item.dose_note}
        </Text>
      ) : null}

      {state.editing ? (
        <View style={styles.edit}>
          <TextField label="Name" value={e.medicine_name} onChangeText={(t) => setEdit({ medicine_name: t })} />
          <TextField label="Strength" value={e.strength} onChangeText={(t) => setEdit({ strength: t })} autoCapitalize="none" />
          <View style={styles.row}>
            <Stepper compact label="Morning" value={e.morning} options={DOSE_OPTIONS} format={dose} onChange={(v) => setEdit({ morning: v })} />
            <Stepper compact label="Noon" value={e.noon} options={DOSE_OPTIONS} format={dose} onChange={(v) => setEdit({ noon: v })} />
            <Stepper compact label="Night" value={e.night} options={DOSE_OPTIONS} format={dose} onChange={(v) => setEdit({ night: v })} />
          </View>
          <Stepper
            label="Days"
            value={e.duration_days ?? 0}
            min={0}
            max={180}
            format={(v) => (v === 0 ? 'Not set' : `${v} days`)}
            onChange={(v) => setEdit({ duration_days: v === 0 ? null : v })}
          />
          <Button label="Done editing" size="sm" variant="secondary" onPress={() => onChange({ editing: false })} />
        </View>
      ) : (
        <Button
          label="Edit line"
          icon="edit-2"
          size="sm"
          variant="ghost"
          fullWidth={false}
          onPress={() => onChange({ editing: true })}
        />
      )}

      <SegmentedControl<Availability>
        options={[
          { value: 'in_stock', label: 'In stock', tone: 'success' },
          { value: 'same_salt', label: 'Same salt', tone: 'warning' },
          { value: 'out', label: 'Out', tone: 'danger' },
        ]}
        value={state.availability}
        onChange={(availability) => onChange({ availability })}
        accessibilityLabel={`Availability for line ${index + 1}`}
      />
      {state.availability === 'same_salt' ? (
        <TextField
          label="Substitute brand"
          value={state.substitute}
          onChangeText={(substitute) => onChange({ substitute })}
          placeholder="e.g. Calpol 500mg"
        />
      ) : null}
      {state.availability !== 'out' ? (
        <TextField
          label="Price for this line (Rs)"
          value={state.price}
          onChangeText={(t) => onChange({ price: t.replace(/[^\d.]/g, '') })}
          keyboardType="decimal-pad"
          placeholder="0"
          hint={state.price ? formatRupees(Number(state.price)) : undefined}
        />
      ) : null}

      <Toggle
        label="Confirm line"
        description="I checked this line against the photo"
        value={state.confirmed}
        onValueChange={(confirmed) => onChange({ confirmed })}
      />
    </Card>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    unclear: { borderColor: colors.caution, borderWidth: 2 },
    confirmed: { borderColor: colors.successText },
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    flex: { flex: 1 },
    edit: { gap: spacing.sm },
    row: { flexDirection: 'row', gap: spacing.sm },
  });
