import type { ReactNode } from 'react';
import { Text, type TextStyle } from 'react-native';
import { metrics, useTheme } from './theme';

export interface InkTextProps {
  children?: ReactNode;
  bold?: boolean;
  /** Inverse video: the only emphasis besides bold (no grey on e-ink). */
  inverse?: boolean;
  large?: boolean;
  /** Single line, clipped (pager rows). */
  line?: boolean;
  style?: TextStyle;
  selectable?: boolean;
}

/** Monospace text on the character grid. */
export function InkText({ children, bold, inverse, large, line, style, selectable }: InkTextProps) {
  const t = useTheme();
  return (
    <Text
      numberOfLines={line ? 1 : undefined}
      ellipsizeMode="clip"
      selectable={selectable}
      style={[{
        fontFamily: metrics.font, fontSize: large ? metrics.size * 1.25 : metrics.size, lineHeight: large ? metrics.line * 1.25 : metrics.line,
        color: inverse ? t.bg : t.fg, backgroundColor: inverse ? t.fg : undefined, fontWeight: bold ? '700' : '400',
      }, style]}
    >
      {children}
    </Text>
  );
}
