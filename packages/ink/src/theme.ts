import { createContext, useContext } from 'react';
import { Platform } from 'react-native';

/** 1-bit palettes. `ink` is the e-ink default: pure black on white, no grey anywhere. */
export const palettes = {
  ink: { fg: '#000000', bg: '#ffffff' },
  lcd: { fg: '#1d2318', bg: '#c7cfb7' },
  inverse: { fg: '#ffffff', bg: '#000000' },
} as const;
export type ThemeName = keyof typeof palettes;

export const metrics = {
  font: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, Menlo, Consolas, monospace' })!,
  size: 16,
  line: 22,
  border: 1,
  borderStrong: 2,
  touch: 48,
  gap: 8,
  cols: 40,
} as const;

export interface Theme { name: ThemeName; fg: string; bg: string }

export const ThemeCtx = createContext<Theme>({ name: 'ink', ...palettes.ink });
export const useTheme = () => useContext(ThemeCtx);
export const themeOf = (name: ThemeName): Theme => ({ name, ...palettes[name] });
