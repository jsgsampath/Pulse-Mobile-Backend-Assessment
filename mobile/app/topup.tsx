import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppScreen } from '../components/AppScreen';
import { Brand } from '../components/Brand';
import { Button } from '../components/Button';
import { Notice } from '../components/Notice';
import { theme } from '../constants/theme';
import { api } from '../services/api';

const options = [5, 10, 20];
export default function TopUpScreen() {
  const [amount, setAmount] = useState<number | null>(10); const [custom, setCustom] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const value = custom ? Number(custom) : amount;
  async function topUp() {
    if (!value || !Number.isInteger(value) || value < 1 || value > 100000) { setError('Enter a whole amount between ₹1 and ₹100,000.'); return; }
    setError(''); setBusy(true);
    try { await api.topUp(value); router.replace('/home'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Top up failed.'); }
    finally { setBusy(false); }
  }
  return <AppScreen><Brand compact /><Pressable accessibilityRole="button" onPress={() => router.back()}><Text style={styles.back}>‹  Back</Text></Pressable><View style={styles.copy}><Text style={styles.kicker}>MOCK WALLET</Text><Text style={styles.title}>Add a little time.</Text><Text style={styles.body}>Credits are mock money for this demo. No payment will be taken.</Text></View>
    <View style={styles.options}>{options.map(option => <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: amount === option && !custom }} onPress={() => { setAmount(option); setCustom(''); }} style={[styles.option, amount === option && !custom && styles.selected]}><Text style={[styles.optionValue, amount === option && !custom && styles.selectedText]}>₹{option}</Text><Text style={[styles.optionSub, amount === option && !custom && styles.selectedText]}>credits</Text></Pressable>)}</View>
    <Text style={styles.label}>Or choose a custom amount</Text><TextInput accessibilityLabel="Custom top up amount" keyboardType="number-pad" value={custom} onChangeText={value => { setCustom(value.replace(/\D/g, '')); if (value) setAmount(null); }} placeholder="₹  Enter amount" placeholderTextColor={theme.colors.muted} style={styles.input} />
    {error ? <Notice message={error} /> : null}<View style={styles.push}><Button onPress={topUp} loading={busy}>Add ₹{value || '—'} mock credits</Button></View></AppScreen>;
}
const styles = StyleSheet.create({ back: { color: theme.colors.primary, fontSize: 15, fontWeight: '700', paddingVertical: 8 }, copy: { gap: 10, marginTop: 12 }, kicker: { color: theme.colors.primary, fontSize: 12, fontWeight: '700', letterSpacing: 1.2 }, title: { color: theme.colors.ink, fontSize: 31, fontWeight: '700' }, body: { color: theme.colors.muted, fontSize: 15, lineHeight: 22 }, options: { flexDirection: 'row', gap: 10, marginTop: 12 }, option: { flex: 1, minHeight: 92, borderRadius: 18, borderWidth: 1, borderColor: theme.colors.line, backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center', gap: 4 }, selected: { borderColor: theme.colors.primary, backgroundColor: theme.colors.mint }, optionValue: { color: theme.colors.ink, fontSize: 22, fontWeight: '700' }, optionSub: { color: theme.colors.muted, fontSize: 12 }, selectedText: { color: theme.colors.primaryDark }, label: { color: theme.colors.ink, fontSize: 14, fontWeight: '700', marginTop: 10 }, input: { height: 56, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line, borderRadius: 15, paddingHorizontal: 16, color: theme.colors.ink, fontSize: 16 }, push: { marginTop: 'auto', paddingBottom: 16 } });
