import type { PropsWithChildren } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { theme } from '../constants/theme';

export function Button({ children, onPress, loading = false, disabled = false, secondary = false, destructive = false }: PropsWithChildren<{ onPress: () => void; loading?: boolean; disabled?: boolean; secondary?: boolean; destructive?: boolean }>) {
  const backgroundColor = secondary ? theme.colors.mint : destructive ? theme.colors.danger : theme.colors.primary;
  const color = secondary ? theme.colors.primaryDark : theme.colors.white;
  return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled || loading} style={({ pressed }) => [styles.button, { backgroundColor }, (pressed || disabled || loading) && styles.dim]}>
    {loading ? <ActivityIndicator color={color} /> : <Text style={[styles.text, { color }]}>{children}</Text>}
  </Pressable>;
}
const styles = StyleSheet.create({ button: { minHeight: 56, borderRadius: theme.radius.button, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' }, text: { fontSize: 16, fontWeight: '700' }, dim: { opacity: 0.65 } });
