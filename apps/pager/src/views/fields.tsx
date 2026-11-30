import { TextInput, View } from 'react-native';
import { Button, ButtonRow, InkText, metrics, useTheme } from '@inkpager/ink';

/** Labelled single-line input on the ink grid. */
export function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange(v: string): void; placeholder?: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 2 }}>
      <InkText>{label}</InkText>
      <TextInput accessibilityLabel={label} autoCapitalize="none" placeholder={placeholder} value={value} onChangeText={onChange}
        style={{ fontFamily: metrics.font, fontSize: metrics.size, color: t.fg, borderWidth: 1, borderColor: t.fg, minHeight: 40, paddingHorizontal: 8 }} />
    </View>
  );
}

/** Exclusive choice rendered as inverted toggle buttons. */
export function Choice<T extends string | number>({ label, options, value, onChange, show }: {
  label: string; options: readonly T[]; value: T; onChange(v: T): void; show?: (v: T) => string;
}) {
  return (
    <View style={{ gap: 2 }}>
      <InkText>{label}</InkText>
      <ButtonRow>{options.map((o) => <Button small key={String(o)} label={show ? show(o) : String(o)} selected={o === value} onPress={() => onChange(o)} />)}</ButtonRow>
    </View>
  );
}
