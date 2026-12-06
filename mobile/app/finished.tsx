import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { AppScreen } from '../components/AppScreen';
import { Brand } from '../components/Brand';
import { Button } from '../components/Button';
import { theme } from '../constants/theme';

function durationLabel(raw: string | string[] | undefined) {
  const seconds = Math.max(0, Number(Array.isArray(raw) ? raw[0] : raw) || 0);
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}
export default function FinishedScreen() {
  const { duration, charged } = useLocalSearchParams<{ duration?: string; charged?: string }>();
  return <AppScreen><Brand compact /><View style={styles.center}><View style={styles.check}><Text style={styles.checkText}>✓</Text></View><Text style={styles.kicker}>CALL COMPLETE</Text><Text style={styles.title}>Thanks for sharing a moment.</Text><Text style={styles.body}>We hope that conversation brought a little light to your day.</Text>
    <View style={styles.summary}><View style={styles.row}><Text style={styles.label}>Duration</Text><Text style={styles.value}>{durationLabel(duration)}</Text></View><View style={styles.line} /><View style={styles.row}><Text style={styles.label}>Total charged</Text><Text style={styles.value}>₹{Number(Array.isArray(charged) ? charged[0] : charged) || 0}</Text></View></View></View>
    <View style={styles.footer}><Button onPress={() => router.replace('/home')}>Back to home</Button><Button secondary onPress={() => router.replace('/listener')}>Talk to Asha again</Button></View></AppScreen>;
}
const styles = StyleSheet.create({ center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 13 }, check: { width: 70, height: 70, borderRadius: 35, backgroundColor: theme.colors.mint, alignItems: 'center', justifyContent: 'center', marginBottom: 10 }, checkText: { color: theme.colors.primary, fontWeight: '700', fontSize: 31 }, kicker: { color: theme.colors.primary, fontWeight: '700', letterSpacing: 1.1, fontSize: 11 }, title: { color: theme.colors.ink, fontWeight: '700', fontSize: 29, textAlign: 'center', letterSpacing: -0.5 }, body: { color: theme.colors.muted, fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 300 }, summary: { width: '100%', marginTop: 24, backgroundColor: theme.colors.surface, borderRadius: 18, padding: 19, gap: 14, borderWidth: 1, borderColor: theme.colors.line }, row: { flexDirection: 'row', justifyContent: 'space-between' }, label: { color: theme.colors.muted, fontSize: 14 }, value: { color: theme.colors.ink, fontSize: 14, fontWeight: '700' }, line: { height: 1, backgroundColor: theme.colors.line }, footer: { gap: 10, paddingBottom: 15 } });
