import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useT } from '@/i18n';
import { useBannerStore, type BannerTone } from '@/stores/bannerStore';
import { radii, spacing, useRoleTheme, type RoleTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

function tones(theme: RoleTheme): Record<BannerTone, { bg: string; fg: string; icon: IconName }> {
  const { colors } = theme;
  return {
    success: { bg: colors.successBg, fg: colors.successText, icon: 'check-circle' },
    info: { bg: theme.accentSoft, fg: theme.accent, icon: 'bell' },
    danger: { bg: colors.dangerBg, fg: colors.danger, icon: 'alert-circle' },
  };
}

export function InAppBanner() {
  const banner = useBannerStore((s) => s.banner);
  const dismiss = useBannerStore((s) => s.dismiss);
  const insets = useSafeAreaInsets();
  const theme = useRoleTheme('pharmacy');
  const t = useT();
  if (!banner) return null;
  const tone = tones(theme)[banner.tone];

  return (
    <View style={[styles.wrap, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
      <Pressable
        onPress={dismiss}
        accessibilityRole="alert"
        accessibilityLabel={`${banner.title}. ${banner.body ?? ''} ${t('banner.dismiss')}`}
        style={[styles.banner, { backgroundColor: tone.bg, shadowColor: theme.colors.shadow }]}
      >
        <Icon name={tone.icon} size={20} color={tone.fg} />
        <View style={styles.text}>
          <Text variant="bodyStrong" color={tone.fg}>
            {banner.title}
          </Text>
          {banner.body ? (
            <Text variant="caption" color={tone.fg}>
              {banner.body}
            </Text>
          ) : null}
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.lg, right: spacing.lg, zIndex: 100 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.card,
    minHeight: 52,
    elevation: 6,
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  text: { flex: 1 },
});
