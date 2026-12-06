import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppScreen } from '../components/AppScreen';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Notice } from '../components/Notice';
import { theme } from '../constants/theme';
import { api } from '../services/api';
import type { Listener, Wallet } from '../types/api';

export default function ListenerScreen() {
  const [listener, setListener] = useState<Listener | null>(null); const [wallet, setWallet] = useState<Wallet | null>(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  useEffect(() => { Promise.all([api.listeners(), api.wallet()]).then(([listeners, credits]) => { setListener(listeners[0] ?? null); setWallet(credits); }).catch(e => setError(e instanceof Error ? e.message : 'Could not load listener.')); }, []);
  async function start() {
    if (busy || !listener) return;
    setBusy(true); setError('');
    try { const call = await api.startCall(listener.id); router.replace({ pathname: '/call/[id]', params: { id: call.id } }); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not start the call.'); }
    finally { setBusy(false); }
  }
  return <AppScreen><Pressable accessibilityRole="button" onPress={() => router.back()}><Text style={styles.back}>‹  Back</Text></Pressable><View style={styles.profile}><Avatar /><Text style={styles.available}>● AVAILABLE TO TALK</Text><Text style={styles.name}>{listener?.name ?? 'Asha'}</Text><Text style={styles.bio}>{listener?.bio ?? 'A warm, thoughtful listener who is here for a good conversation.'}</Text></View>
    <View style={styles.card}><Text style={styles.cardTitle}>A little about this call</Text><View style={styles.row}><Text style={styles.rowLabel}>Your balance</Text><Text style={styles.rowValue}>{wallet ? `₹${wallet.balance}` : 'Loading…'}</Text></View><View style={styles.row}><Text style={styles.rowLabel}>Call rate</Text><Text style={styles.rowValue}>₹1 / started minute</Text></View><Text style={styles.hint}>The first minute is charged when you connect. Your balance and call timer are managed by the server.</Text></View>
    {error ? <Notice message={error} /> : null}<View style={styles.footer}><Button onPress={start} loading={busy} disabled={!listener}>Start mock call</Button><Text style={styles.disclaimer}>No real audio, microphone, or payment connection.</Text></View></AppScreen>;
}
const styles = StyleSheet.create({ back: { color: theme.colors.primary, fontSize: 15, fontWeight: '700', paddingVertical: 8 }, profile: { alignItems: 'center', gap: 12, paddingTop: 12 }, available: { color: theme.colors.primary, fontSize: 11, fontWeight: '700', letterSpacing: 1 }, name: { color: theme.colors.ink, fontSize: 33, fontWeight: '700' }, bio: { color: theme.colors.muted, textAlign: 'center', fontSize: 15, lineHeight: 22, maxWidth: 285 }, card: { backgroundColor: theme.colors.surface, borderRadius: 20, padding: 18, gap: 15, borderWidth: 1, borderColor: theme.colors.line, marginTop: 10 }, cardTitle: { color: theme.colors.ink, fontWeight: '700', fontSize: 16 }, row: { flexDirection: 'row', justifyContent: 'space-between' }, rowLabel: { color: theme.colors.muted, fontSize: 14 }, rowValue: { color: theme.colors.ink, fontSize: 14, fontWeight: '700' }, hint: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, borderTopWidth: 1, borderColor: theme.colors.line, paddingTop: 12 }, footer: { marginTop: 'auto', gap: 12, paddingBottom: 12 }, disclaimer: { textAlign: 'center', color: theme.colors.muted, fontSize: 12 } });
