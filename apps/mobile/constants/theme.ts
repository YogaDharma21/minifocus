import { Platform } from 'react-native';

export const Palette = {
  background: '#14141b',
  bgWell: '#101016',
  card: '#1c1c26',
  surface: '#242430',
  active: '#2c2c3a',
  text: '#e8e8e2',
  mutedText: '#a2a5b2',
  subtleText: '#9095a6',
  border: 'rgba(255, 255, 255, 0.08)',
  borderSubtle: 'rgba(255, 255, 255, 0.06)',
  borderHairline: 'rgba(255, 255, 255, 0.05)',
  pigment: '#506384',
  pigmentFg: '#f2f4f8',
  signal: '#93add4',
  ring: '#93add4',
  heatEmpty: '#1d1d28',
  heatLow: 'rgba(80, 99, 132, 0.36)',
  heatMed: 'rgba(80, 99, 132, 0.64)',
  heatHigh: '#506384',
  heatPeak: '#93add4',
  tint: '#e8e8e2',
  tabIconDefault: '#9095a6',
  tabIconSelected: '#e8e8e2',
  icon: '#a2a5b2',
  primary: '#506384',
  primaryText: '#f2f4f8',
} as const;

export const Colors = {
  dark: Palette,
} as const;

export const Fonts = {
  regular: {
    ios: 'System',
    android: 'sans-serif',
    web: '"IBM Plex Sans", system-ui, -apple-system, sans-serif',
  },
  mono: {
    ios: 'Menlo',
    android: 'monospace',
    web: '"IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace',
  },
} as const;

export const sansFontFamily = Platform.select({
  ios: Fonts.regular.ios,
  android: Fonts.regular.android,
  web: Fonts.regular.web,
  default: Fonts.regular.android,
});

export const monoFontFamily = Platform.select({
  ios: Fonts.mono.ios,
  android: Fonts.mono.android,
  web: Fonts.mono.web,
  default: Fonts.mono.android,
});

export const Radius = {
  micro: 2,
  control: 6,
  card: 8,
  overlay: 10,
  pill: 9999,
} as const;
