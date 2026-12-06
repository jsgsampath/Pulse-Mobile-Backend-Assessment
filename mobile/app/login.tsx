import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { AppScreen } from '../components/AppScreen';
import { Brand } from '../components/Brand';
import { Button } from '../components/Button';
import { Notice } from '../components/Notice';
import { theme } from '../constants/theme';
import { api } from '../services/api';

export default function LoginScreen() {
  const [phone, setPhone] = useState('+910000000001');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit() {
    setError(''); setBusy(true);
    try { await api.requestOtp(phone.trim()); router.push({ pathname: '/otp', params: { phone: phone.trim() } }); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not request a code.'); }
    finally { setBusy(false); }
  }
  return <AppScreen><Brand /><View style={styles.copy}><Text style={styles.eyebrow}>A quieter kind of connection</Text><Text style={styles.title}>Make room for a good conversation.</Text><Text style={styles.body}>Talk with a thoughtful listener whenever you need a little company.</Text></View>
    <View style={styles.form}><Text style={styles.label}>Phone number</Text><TextInput accessibilityLabel="Phone number" autoComplete="tel" keyboardType="phone-pad" value={phone} onChangeText={setPhone} style={styles.input} placeholder="+91 00000 00001" placeholderTextColor={theme.colors.muted} />
    {error ? <Notice message={error} /> : null}<Button onPress={submit} loading={busy}>Continue</Button><Text style={styles.fine}>We’ll send a one-time code to verify your number.</Text></View></AppScreen>;
}
const styles = StyleSheet.create({ copy: { marginTop: 36, gap: 12 }, eyebrow: { color: theme.colors.primary, fontWeight: '700', fontSize: 13, letterSpacing: 1 }, title: { color: theme.colors.ink, fontSize: 36, fontWeight: '700', letterSpacing: -1.1, lineHeight: 42 }, body: { color: theme.colors.muted, fontSize: 16, lineHeight: 24 }, form: { marginTop: 'auto', gap: 14, paddingBottom: 20 }, label: { color: theme.colors.ink, fontSize: 14, fontWeight: '700' }, input: { backgroundColor: theme.colors.surface, borderRadius: 15, borderWidth: 1, borderColor: theme.colors.line, height: 56, paddingHorizontal: 16, color: theme.colors.ink, fontSize: 17 }, fine: { textAlign: 'center', color: theme.colors.muted, fontSize: 12 } });
