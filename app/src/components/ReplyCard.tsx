import { StyleSheet, View } from 'react-native';

import { useT, type Translate, type TranslationKey } from '@/i18n';
import { formatKm, formatRupees, minutesBetween } from '@/lib/format';
import type { ReplyRow } from '@/services/requests';
import { spacing, useColors, useRoleTheme, useThemedStyles, type RoleTheme } from '@/theme';
import type { CorrectableField, PrescriptionItem, QuoteLine } from '@/types/models';

import { Badge } from './Badge';
import { Card } from './Card';
import { Icon } from './Icon';
import { Text } from './Text';

const FIELD_LABEL: Record<CorrectableField, TranslationKey> = {
  medicine_name: 'reply.field.medicine_name',
  strength: 'reply.field.strength',
  morning: 'reply.field.morning',
  noon: 'reply.field.noon',
  night: 'reply.field.night',
  duration_days: 'reply.field.duration_days',
  total_qty: 'reply.field.total_qty',
};

function availabilityLabel(availability: QuoteLine['availability'], t: Translate): string {
  if (availability === 'in_stock') return t('reply.inStock');
  if (availability === 'same_salt') return t('reply.sameSaltA11y');
  return t('reply.out');
}

export function availableLines(lines: QuoteLine[]): QuoteLine[] {
  return lines.filter((l) => l.availability !== 'out');
}

function AvailabilityChip({ line, name }: { line: QuoteLine; name: string }) {
  const shared = useColors();
  const styles = useThemedStyles(makeStyles);
  const t = useT();
  const config =
    line.availability === 'in_stock'
      ? { symbol: '✓', bg: shared.successBg, fg: shared.successText, text: name }
      : line.availability === 'same_salt'
        ? {
            symbol: '↺',
            bg: shared.warningBg,
            fg: shared.warningText,
            text: t('reply.sameSalt', { name: line.substitute_name || name }),
          }
        : { symbol: '✕', bg: shared.dangerBg, fg: shared.danger, text: name };

  return (
    <View
      style={[styles.chip, { backgroundColor: config.bg }]}
      accessibilityLabel={`${config.text}: ${availabilityLabel(line.availability, t)}`}
    >
      <Text variant="label" color={config.fg}>
        {config.symbol} {config.text}
      </Text>
    </View>
  );
}

interface ReplyCardProps {
  reply: ReplyRow;
  items: PrescriptionItem[];
  selected: boolean;
  onPress?: () => void;
}

export function ReplyCard({ reply, items, selected, onPress }: ReplyCardProps) {
  const theme = useRoleTheme();
  const styles = useThemedStyles(makeStyles);
  const shared = theme.colors;
  const t = useT();
  const quote = reply.quote;
  if (!quote) return null;

  const nameOf = (itemId: string) => items.find((i) => i.id === itemId)?.medicine_name ?? t('reply.medicine');
  const corrections = quote.lines.flatMap((line) =>
    Object.entries(line.corrections ?? {}).map(([field, change]) => ({
      key: `${line.item_id}-${field}`,
      medicine: nameOf(line.item_id),
      field: field in FIELD_LABEL ? t(FIELD_LABEL[field as CorrectableField]) : field,
      from: change?.from ?? '—',
      to: change?.to ?? '—',
    })),
  );
  const distance = reply.pharmacy?.is_demo ? null : formatKm(reply.distance_km);
  const minutes = minutesBetween(reply.sent_at, quote.created_at);
  const canReserve = availableLines(quote.lines).length > 0;

  return (
    <Card
      onPress={canReserve ? onPress : undefined}
      selected={selected}
      accessibilityLabel={`${reply.pharmacy?.name ?? t('replies.pharmacy')}, ${formatRupees(quote.total_price)}`}
    >
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text variant="heading" numberOfLines={1}>
            {reply.pharmacy?.name ?? t('replies.pharmacy')}
          </Text>
          <Text variant="caption" color={shared.textSecondary}>
            {[distance, t('reply.repliedIn', { m: minutes })].filter(Boolean).join(' · ')}
          </Text>
        </View>
        {canReserve ? (
          <Icon
            name={selected ? 'check-circle' : 'circle'}
            size={22}
            color={selected ? theme.accent : shared.textMuted}
          />
        ) : null}
      </View>

      <Badge
        label={quote.verdict === 'corrected' ? t('status.corrected') : t('common.verified')}
        tone="success"
        icon="shield"
      />

      <View style={styles.chips}>
        {quote.lines.map((line) => (
          <AvailabilityChip key={line.item_id} line={line} name={nameOf(line.item_id)} />
        ))}
      </View>

      <View style={styles.totalRow}>
        <Text variant="caption" color={shared.textSecondary}>
          {t('reply.total')}
        </Text>
        <Text variant="heading" color={shared.price}>
          {formatRupees(quote.total_price)}
        </Text>
      </View>

      {quote.note ? (
        <Text color={shared.textSecondary}>&ldquo;{quote.note}&rdquo;</Text>
      ) : null}

      {corrections.length > 0 ? (
        <View style={styles.corrections}>
          <Text variant="label" color={theme.accent}>
            {t('reply.corrected')}
          </Text>
          {corrections.map((c) => (
            <Text key={c.key} variant="caption" color={shared.text}>
              {c.medicine} · {c.field}: {String(c.from)} → {String(c.to)}
            </Text>
          ))}
        </View>
      ) : null}

      {!canReserve ? (
        <Text variant="caption" color={shared.danger}>
          {t('reply.noneAvailable')}
        </Text>
      ) : null}
    </Card>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    flex: { flex: 1 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
    chip: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: 999 },
    totalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    corrections: {
      gap: 2,
      padding: spacing.sm,
      borderRadius: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
  });
