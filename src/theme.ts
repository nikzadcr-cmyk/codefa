// تم تیرهٔ کدفا — CodeFa dark theme
import { Platform } from 'react-native';

export const colors = {
  bg: '#0B0F17',
  bgSoft: '#101728',
  card: '#141B2E',
  cardAlt: '#1B2440',
  border: '#252E48',
  text: '#E7ECF5',
  muted: '#93A0B8',
  faint: '#5B6478',
  accent: '#7C5CFF',
  accentSoft: 'rgba(124,92,255,0.16)',
  green: '#34D399',
  greenSoft: 'rgba(52,211,153,0.13)',
  yellow: '#FBBF24',
  yellowSoft: 'rgba(251,191,36,0.12)',
  red: '#F87171',
  redSoft: 'rgba(248,113,113,0.12)',
  blue: '#60A5FA',
  cyan: '#22D3EE',
  codeBg: '#0D1322',
  userBubble: '#26314F',
  assistantBubble: '#111A2E',
};

export const radius = { sm: 8, md: 14, lg: 22, xl: 28 };

/** فونت فارسی — روی وب وزیرمتن، روی موبایل فونت سیستم */
export const font: string | undefined = Platform.select({
  web: 'Vazirmatn, Tahoma, sans-serif',
  default: undefined,
});

export const monoFont: string = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: "'JetBrains Mono', Consolas, monospace",
});
