import { Pressable, View } from 'react-native';
import { InkText } from './text';
import { metrics, useTheme } from './theme';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  /** Toggle state: shown inverted. */
  selected?: boolean;
  small?: boolean;
  accessibilityLabel?: string;
}

/** Bordered, square button. Pressed/selected = inverse video; no ripple, no opacity fade. */
export function Button({ label, onPress, disabled, selected, small, accessibilityLabel }: ButtonProps) {
  const t = useTheme();
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled, selected }}
      android_disableSound
      unstable_pressDelay={0}
    >
      {({ pressed }) => {
        const inv = (pressed || selected) && !disabled;
        return (
          <View style={{
            minHeight: small ? 36 : metrics.touch, minWidth: small ? 36 : metrics.touch, paddingHorizontal: 10,
            justifyContent: 'center', alignItems: 'center', borderWidth: metrics.border, borderColor: t.fg,
            borderStyle: disabled ? 'dashed' : 'solid', backgroundColor: inv ? t.fg : t.bg,
          }}>
            <InkText inverse={inv}>{label}</InkText>
          </View>
        );
      }}
    </Pressable>
  );
}

/** Horizontal row of buttons with grid gap. */
export function ButtonRow({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: metrics.gap, alignItems: 'center' }}>{children}</View>;
}
