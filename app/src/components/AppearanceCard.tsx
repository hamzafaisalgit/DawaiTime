import { useAppearanceStore, type AppearancePreference } from '@/stores/appearanceStore';
import { useColors } from '@/theme';

import { Card } from './Card';
import { SegmentedControl } from './SegmentedControl';
import { Text } from './Text';

const OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

export function AppearanceCard() {
  const colors = useColors();
  const preference = useAppearanceStore((s) => s.preference);
  const setPreference = useAppearanceStore((s) => s.setPreference);

  return (
    <Card>
      <Text variant="heading">Appearance</Text>
      <Text variant="caption" color={colors.textSecondary}>
        System follows your phone&apos;s dark mode setting.
      </Text>
      <SegmentedControl<AppearancePreference>
        options={OPTIONS}
        value={preference}
        onChange={setPreference}
        accessibilityLabel="Appearance"
      />
    </Card>
  );
}
