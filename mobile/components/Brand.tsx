import { StyleSheet, Text, View } from 'react-native';
import { theme } from '../constants/theme';

export function Brand({ compact = false }: { compact?: boolean }) {
  return <View style={styles.row} accessibilityLabel="Pulse">
    <View style={styles.mark}><Text style={styles.wave}>∿</Text></View>
    <Text style={[styles.word, compact && styles.compact]}>pulse</Text>
  </View>;
}
const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 10 }, mark: { width: 38, height: 38, borderRadius: 14, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' }, wave: { color: 'white', fontSize: 29, lineHeight: 32, fontWeight: '700' }, word: { color: theme.colors.ink, fontSize: 25, fontWeight: '700', letterSpacing: -1 }, compact: { fontSize: 20 } });
