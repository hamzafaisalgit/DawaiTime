import { Image, StyleSheet, View } from 'react-native';

import { useT } from '@/i18n';
import { rxStatusBadge } from '@/lib/rxStatus';
import type { PrescriptionSummary } from '@/services/prescriptions';
import { spacing, useRoleTheme, useThemedStyles, type RoleTheme } from '@/theme';

import { Badge } from './Badge';
import { Card } from './Card';
import { Icon } from './Icon';
import { Text } from './Text';

interface PrescriptionCardProps {
  prescription: PrescriptionSummary;
  photoUrl?: string;
  onPress: () => void;
  onLongPress?: () => void;
  // Caregivers see who the prescription is for.
  showPerson?: boolean;
}

export function PrescriptionCard({
  prescription,
  photoUrl,
  onPress,
  onLongPress,
  showPerson = false,
}: PrescriptionCardProps) {
  const theme = useRoleTheme();
  const styles = useThemedStyles(makeStyles);
  const shared = theme.colors;
  const t = useT();
  const badge = rxStatusBadge(prescription.status, prescription.verified_by_pharmacy_id !== null, t);
  const date = new Date(prescription.created_at).toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const count = prescription.medicineCount;
  const person = showPerson ? prescription.recipientName : null;

  return (
    <Card
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityHint={onLongPress ? t('rxCard.longPress') : undefined}
      accessibilityLabel={`${person ? `${t('rxCard.for', { name: person })}. ` : ''}${t('rxCard.a11y', { date, count, status: badge.label })}`}
    >
      <View style={styles.row}>
        {photoUrl ? (
          <Image source={{ uri: photoUrl }} style={styles.thumb} accessibilityIgnoresInvertColors />
        ) : (
          <View style={[styles.thumb, styles.thumbEmpty, { backgroundColor: theme.accentSoft }]}>
            <Icon name="file-text" size={22} color={theme.accent} />
          </View>
        )}
        <View style={styles.body}>
          {person ? (
            <Text variant="label" color={theme.accent} numberOfLines={1}>
              {t('rxCard.for', { name: person })}
            </Text>
          ) : null}
          <Text variant="bodyStrong" numberOfLines={1}>
            {prescription.doctor_name || t('rxCard.untitled')}
          </Text>
          <Text variant="caption" color={shared.textSecondary}>
            {date} · {t(count === 1 ? 'common.medicines.one' : 'common.medicines.other', { count })}
          </Text>
          <Badge label={badge.label} tone={badge.tone} />
        </View>
        <Icon name="chevron-right" size={20} color={shared.textMuted} />
      </View>
    </Card>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    thumb: { width: 64, height: 64, borderRadius: 12, backgroundColor: colors.border },
    thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
    body: { flex: 1, gap: spacing.xs },
  });
