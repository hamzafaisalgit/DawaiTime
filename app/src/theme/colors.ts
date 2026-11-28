export type ColorScheme = 'light' | 'dark';

export interface ThemeColors {
  surface: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  successBg: string;
  successText: string;
  warningBg: string;
  warningText: string;
  dangerBg: string;
  danger: string;
  price: string;
  // Border on lines that need a second look.
  caution: string;
  overlay: string;
  // Text and icons drawn on an accent background.
  onAccent: string;
  shadow: string;
  white: string;
}

// Dark values keep every text pair at 4.5:1 or better (body text on surfaces is above 8:1).
export const palettes: Record<ColorScheme, ThemeColors> = {
  light: {
    surface: '#FFFFFF',
    text: '#15201B',
    textSecondary: '#4F5A54',
    textMuted: '#7A847E',
    border: '#E3E6E1',
    successBg: '#E2F1E9',
    successText: '#155A41',
    warningBg: '#FBF0E1',
    warningText: '#7A4510',
    dangerBg: '#FBEAE3',
    danger: '#9A3412',
    price: '#8A4B0C',
    caution: '#D99A3D',
    overlay: 'rgba(21, 32, 27, 0.45)',
    onAccent: '#FFFFFF',
    shadow: '#000000',
    white: '#FFFFFF',
  },
  dark: {
    surface: '#1A201D',
    text: '#E8EDEA',
    textSecondary: '#B0BAB4',
    textMuted: '#929D97',
    border: '#2E3833',
    successBg: '#173A2B',
    successText: '#8EDBB5',
    warningBg: '#3B2B12',
    warningText: '#F3C98E',
    dangerBg: '#45231A',
    danger: '#F5A88E',
    price: '#F2B872',
    caution: '#C9913A',
    overlay: 'rgba(0, 0, 0, 0.6)',
    onAccent: '#0A1712',
    shadow: '#000000',
    white: '#FFFFFF',
  },
};

export type RoleKey = 'patient' | 'pharmacy';

export interface RolePalette {
  accent: string;
  accentPressed: string;
  accentSoft: string;
  background: string;
}

export const rolePalettes: Record<ColorScheme, Record<RoleKey, RolePalette>> = {
  light: {
    patient: {
      accent: '#1E6B50',
      accentPressed: '#175440',
      accentSoft: '#E2F1E9',
      background: '#F5F6F3',
    },
    pharmacy: {
      accent: '#1F5A85',
      accentPressed: '#18476A',
      accentSoft: '#E3EDF5',
      background: '#F4F6F8',
    },
  },
  dark: {
    patient: {
      accent: '#5CC69C',
      accentPressed: '#4AAE87',
      accentSoft: '#173A2D',
      background: '#101513',
    },
    pharmacy: {
      accent: '#7DB7E3',
      accentPressed: '#68A2CE',
      accentSoft: '#18304A',
      background: '#0F1318',
    },
  },
};

// Things that must look the same in both modes (the QR code, the full-screen alarm).
export const fixedColors = {
  qrDark: '#000000',
  qrLight: '#FFFFFF',
  alarmAccent: rolePalettes.light.patient.accent,
} as const;
