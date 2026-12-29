import { Colors } from '../constants/theme';

type ColorKey = keyof typeof Colors.dark;

export function useThemeColor(
  propsOrColorName: { light?: string; dark?: string } | ColorKey,
  colorName?: ColorKey,
): string {
  const colors = Colors.dark;

  if (typeof propsOrColorName === 'string') {
    return colors[propsOrColorName];
  }

  const targetKey = colorName || 'text';
  if (propsOrColorName?.dark) {
    return propsOrColorName.dark;
  }

  return colors[targetKey];
}
