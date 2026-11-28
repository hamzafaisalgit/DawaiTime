import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { spacing, useRoleTheme } from '@/theme';

import { Badge } from './Badge';
import { Button } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';

interface DocumentRowProps {
  label: string;
  uploaded: boolean;
  uploading: boolean;
  disabled?: boolean;
  onPress: () => void;
}

export function DocumentRow({ label, uploaded, uploading, disabled, onPress }: DocumentRowProps) {
  const theme = useRoleTheme();
  const shared = theme.colors;

  return (
    <View style={styles.row}>
      <View style={[styles.icon, { backgroundColor: uploaded ? shared.successBg : theme.accentSoft }]}>
        <Icon
          name={uploaded ? 'check' : 'file-text'}
          size={18}
          color={uploaded ? shared.successText : theme.accent}
        />
      </View>
      <View style={styles.text}>
        <Text variant="bodyStrong">{label}</Text>
        <Badge
          label={uploaded ? 'Uploaded' : 'Not uploaded'}
          tone={uploaded ? 'success' : 'neutral'}
        />
      </View>
      {uploading ? (
        <ActivityIndicator color={theme.accent} style={styles.spinner} />
      ) : (
        <Button
          label={uploaded ? 'Replace' : 'Upload'}
          variant={uploaded ? 'ghost' : 'secondary'}
          size="sm"
          fullWidth={false}
          disabled={disabled}
          onPress={onPress}
          accessibilityHint={`${uploaded ? 'Replace' : 'Upload'} ${label}`}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: spacing.xs },
  spinner: { width: 80 },
});
