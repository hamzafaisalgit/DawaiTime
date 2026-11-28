import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useT } from '@/i18n';
import { radii, sizes, spacing, useColors, useThemedStyles, type RoleTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface SheetAction {
  label: string;
  icon: IconName;
  danger?: boolean;
  onPress: () => void;
}

interface ActionSheetProps {
  visible: boolean;
  title: string;
  actions: SheetAction[];
  onClose: () => void;
}

export function ActionSheet({ visible, title, actions, onClose }: ActionSheetProps) {
  const styles = useThemedStyles(makeStyles);
  const colors = useColors();
  const t = useT();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('sheet.closeMenu')}>
        {/* Taps on the sheet itself shouldn't close it. */}
        <Pressable onPress={() => undefined} accessible={false}>
          <SafeAreaView edges={['bottom']} style={styles.sheet}>
            <Text variant="label" style={styles.title}>
              {title}
            </Text>
            {actions.map((action) => (
              <Pressable
                key={action.label}
                onPress={() => {
                  onClose();
                  action.onPress();
                }}
                accessibilityRole="button"
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <Icon name={action.icon} size={20} color={action.danger ? colors.danger : colors.text} />
                <Text variant="bodyStrong" color={action.danger ? colors.danger : colors.text}>
                  {action.label}
                </Text>
              </Pressable>
            ))}
            <View style={styles.divider} />
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <Icon name="x" size={20} color={colors.textSecondary} />
              <Text variant="bodyStrong" color={colors.textSecondary}>
                {t('common.cancel')}
              </Text>
            </Pressable>
          </SafeAreaView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
    sheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: radii.card,
      borderTopRightRadius: radii.card,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.lg,
      paddingBottom: spacing.sm,
    },
    title: { color: colors.textSecondary, paddingBottom: spacing.sm },
    row: {
      minHeight: sizes.touch + 8,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      borderRadius: radii.sm,
    },
    pressed: { opacity: 0.6 },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing.xs },
  });
