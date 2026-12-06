import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { AppScreen } from '../components/AppScreen';
import { Brand } from '../components/Brand';
import { Button } from '../components/Button';
import { Notice } from '../components/Notice';
import { theme } from '../constants/theme';
import { api } from '../services/api';

export default function OtpScreen() {
  const { phone: rawPhone } = useLocalSearchParams<{ phone: string }>();
  const phone = Array.isArray(rawPhone) ? rawPhone[0] : rawPhone ?? '';
  const [code, setCode] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function verify() {
    setError(''); setBusy(true);
    try { await api.verifyOtp(phone, code.trim()); router.replace('/home'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not verify this code.'); }
    finally { setBusy(false); }
  }
  return <AppScreen><Brand /><View style={styles.copy}><Text style={styles.eyebrow}>VERIFY YOUR NUMBER</Text><Text style={styles.title}>Enter your code</Text><Text style={styles.body}>We sent a six-digit code to {phone}.</Text></View>
    <View style={styles.form}><TextInput accessibilityLabel="Verification code" autoComplete="one-time-code" keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode} style={styles.input} placeholder="······" placeholderTextColor={theme.colors.muted} />
      {error ? <Notice message={error} /> : null}<Button onPress={verify} loading={busy}>Verify and continue</Button><Button secondary onPress={() => router.replace('/login')}>Change phone number</Button></View></AppScreen>;
}
const styles = StyleSheet.create({ copy: { marginTop: 40, gap: 12 }, eyebrow: { color: theme.colors.primary, fontWeight: '700', fontSize: 12, letterSpacing: 1.2 }, title: { color: theme.colors.ink, fontSize: 34, fontWeight: '700' }, body: { color: theme.colors.muted, fontSize: 16, lineHeight: 24 }, form: { marginTop: 'auto', gap: 14, paddingBottom: 18 }, input: { backgroundColor: theme.colors.surface, borderRadius: 15, borderWidth: 1, borderColor: theme.colors.line, height: 68, paddingHorizontal: 16, color: theme.colors.ink, fontSize: 27, letterSpacing: 12, textAlign: 'center' } });
