import { Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/i18n';
import { sizes, useRoleTheme, useThemedStyles, type RoleTheme } from '@/theme';

import { Icon } from './Icon';

export function ScanTabButton({ onPress }: { onPress: () => void }) {
  const theme = useRoleTheme();
  const styles = useThemedStyles(makeStyles);
  const t = useT();

  return (
    <View style={styles.slot}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={t('tabs.scanLabel')}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: pressed ? theme.accentPressed : theme.accent },
        ]}
      >
        <Icon name="camera" size={26} color={theme.colors.onAccent} />
      </Pressable>
    </View>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    slot: { flex: 1, alignItems: 'center' },
    button: {
      width: sizes.scanButton,
      height: sizes.scanButton,
      borderRadius: sizes.scanButton / 2,
      marginTop: -sizes.scanButton / 3,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 4,
      borderColor: colors.surface,
      elevation: 6,
      shadowColor: colors.shadow,
      shadowOpacity: 0.18,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
    },
  });
