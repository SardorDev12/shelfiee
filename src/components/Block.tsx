import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

/** A saturated block with two soft circles of colour behind its content, the way the landing page's tiles look. */
export function Block({ bg, glowA, glowB, radius, padding, onPress, label, children, style }: {
  bg: string;
  glowA?: string;
  glowB?: string;
  radius: number;
  padding: number;
  onPress?: () => void;
  label?: string;
  children: ReactNode;
  style?: object;
}) {
  const body = (
    <View style={[{ backgroundColor: bg, borderRadius: radius, padding, overflow: 'hidden' }, style]}>
      {glowA ? <View pointerEvents="none" style={{ position: 'absolute', right: -50, top: -60, width: 190, height: 190, borderRadius: 95, backgroundColor: glowA, opacity: 0.4 }} /> : null}
      {glowB ? <View pointerEvents="none" style={{ position: 'absolute', left: -60, bottom: -80, width: 170, height: 170, borderRadius: 85, backgroundColor: glowB, opacity: 0.22 }} /> : null}
      {children}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.88 }]}>
      {body}
    </Pressable>
  );
}
