import { useResolvedScheme } from '@/stores/appearanceStore';
import { useEffectiveRole } from '@/stores/authStore';
import type { UserRole } from '@/types/models';

import {
  palettes,
  rolePalettes,
  type ColorScheme,
  type RoleKey,
  type RolePalette,
  type ThemeColors,
} from './colors';

export function roleKeyFor(role: UserRole | null | undefined): RoleKey {
  return role === 'pharmacy' ? 'pharmacy' : 'patient';
}

export interface RoleTheme extends RolePalette {
  role: RoleKey;
  scheme: ColorScheme;
  colors: ThemeColors;
}

function build(scheme: ColorScheme, role: RoleKey): RoleTheme {
  return { role, scheme, colors: palettes[scheme], ...rolePalettes[scheme][role] };
}

// Four fixed objects, so a theme's identity only changes when the role or mode does.
const THEMES: Record<ColorScheme, Record<RoleKey, RoleTheme>> = {
  light: { patient: build('light', 'patient'), pharmacy: build('light', 'pharmacy') },
  dark: { patient: build('dark', 'patient'), pharmacy: build('dark', 'pharmacy') },
};

export function themeFor(role: RoleKey, scheme: ColorScheme): RoleTheme {
  return THEMES[scheme][role];
}

export function useRoleTheme(override?: RoleKey): RoleTheme {
  const role = useEffectiveRole();
  const scheme = useResolvedScheme();
  return THEMES[scheme][override ?? roleKeyFor(role)];
}

export function useColors(): ThemeColors {
  return palettes[useResolvedScheme()];
}

const styleCache = new WeakMap<object, Map<RoleTheme, unknown>>();

function stylesFor<T>(factory: (theme: RoleTheme) => T, theme: RoleTheme): T {
  let byTheme = styleCache.get(factory);
  if (!byTheme) {
    byTheme = new Map();
    styleCache.set(factory, byTheme);
  }
  if (!byTheme.has(theme)) byTheme.set(theme, factory(theme));
  return byTheme.get(theme) as T;
}

// Module-level style factories, built once per theme: const styles = useThemedStyles(makeStyles).
export function useThemedStyles<T>(factory: (theme: RoleTheme) => T, override?: RoleKey): T {
  return stylesFor(factory, useRoleTheme(override));
}
