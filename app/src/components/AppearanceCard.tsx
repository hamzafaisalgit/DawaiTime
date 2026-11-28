import { useT } from '@/i18n';
import { useAppearanceStore, type AppearancePreference } from '@/stores/appearanceStore';
import { useColors } from '@/theme';

import { Card } from './Card';
import { SegmentedControl } from './SegmentedControl';
import { Text } from './Text';


export function AppearanceCard() {
  const colors = useColors();
  const t = useT();
  const options = [
    { value: 'system', label: t('appearance.system') },
    { value: 'light', label: t('appearance.light') },
    { value: 'dark', label: t('appearance.dark') },
  ] as const;
  const preference = useAppearanceStore((s) => s.preference);
  const setPreference = useAppearanceStore((s) => s.setPreference);

  return (
    <Card>
      <Text variant="heading">{t('appearance.title')}</Text>
      <Text variant="caption" color={colors.textSecondary}>
        {t('appearance.hint')}
      </Text>
      <SegmentedControl<AppearancePreference>
        options={options}
        value={preference}
        onChange={setPreference}
        accessibilityLabel={t('appearance.title')}
      />
    </Card>
  );
}
