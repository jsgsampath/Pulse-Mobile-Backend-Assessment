import { useCallback, useState } from 'react';
import { useFocusEffect, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppScreen } from '../components/AppScreen';
import { Brand } from '../components/Brand';
import { Button } from '../components/Button';
import { CallHistoryCard } from '../components/CallHistoryCard';
import { Notice } from '../components/Notice';
import { theme } from '../constants/theme';
import { api } from '../services/api';
import type { CallHistoryPage, Wallet } from '../types/api';

export default function HomeScreen() {
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [walletLoading, setWalletLoading] = useState(true);
  const [walletError, setWalletError] = useState('');
  const [history, setHistory] = useState<CallHistoryPage | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');

  useFocusEffect(useCallback(() => {
    let mounted = true;
    setWalletLoading(true);
    setHistoryLoading(true);
    api.wallet().then(value => {
      if (mounted) { setWallet(value); setWalletError(''); }
    }).catch(error => {
      if (mounted) setWalletError(error instanceof Error ? error.message : 'Could not load wallet.');
    }).finally(() => { if (mounted) setWalletLoading(false); });
    api.callHistory(5, 0).then(value => {
      if (mounted) { setHistory(value); setHistoryError(''); }
    }).catch(error => {
      if (mounted) setHistoryError(error instanceof Error ? error.message : 'Could not load recent calls.');
    }).finally(() => { if (mounted) setHistoryLoading(false); });
    return () => { mounted = false; };
  }, []));

  async function refreshHistory() {
    setHistoryLoading(true);
    try { setHistory(await api.callHistory(5, 0)); setHistoryError(''); }
    catch (error) { setHistoryError(error instanceof Error ? error.message : 'Could not load recent calls.'); }
    finally { setHistoryLoading(false); }
  }

  async function logout() { await api.logout(); router.replace('/login'); }

  return <AppScreen>
    <View style={styles.header}><Brand compact /><Pressable accessibilityRole="button" onPress={logout}><Text style={styles.logout}>Log out</Text></Pressable></View>
    <View style={styles.greeting}><Text style={styles.kicker}>YOUR SPACE TO TALK</Text><Text style={styles.title}>Good to have you here.</Text><Text style={styles.body}>A thoughtful conversation can change the shape of a day.</Text></View>
    <View style={styles.wallet}><Text style={styles.walletLabel}>WALLET BALANCE</Text><View style={styles.balanceRow}><Text style={styles.rupee}>₹</Text><Text style={styles.amount}>{walletLoading ? '—' : wallet?.balance ?? '—'}</Text></View><Text style={styles.walletFoot}>₹1 per started minute</Text><Pressable accessibilityRole="button" onPress={() => router.push('/topup')} style={styles.addCredit}><Text style={styles.addText}>＋ Add credits</Text></Pressable></View>
    {walletError ? <Notice message={walletError} /> : null}
    <View style={styles.sectionHead}><Text style={styles.sectionTitle}>Your listener</Text><Text style={styles.online}>● Available</Text></View>
    <View style={styles.listenerCard}><View style={styles.avatar}><Text style={styles.avatarText}>A</Text></View><View style={styles.listenerInfo}><Text style={styles.name}>Asha</Text><Text style={styles.bio}>A warm, thoughtful listener</Text></View><Text style={styles.arrow}>›</Text></View>
    <Button onPress={() => router.push('/listener')}>Meet Asha</Button>
    <Text style={styles.note}>Mock audio call · No microphone or camera access</Text>

    <View style={styles.historyHeader}><Text style={styles.sectionTitle}>Recent calls</Text><Pressable accessibilityRole="button" onPress={() => router.push('/history')} hitSlop={8}><Text style={styles.viewAll}>View all</Text></Pressable></View>
    {historyLoading ? <Text style={styles.stateText}>Loading recent calls…</Text> : null}
    {historyError ? <View style={styles.errorRow}><Notice message={historyError} /><Pressable accessibilityRole="button" onPress={refreshHistory}><Text style={styles.retry}>Retry</Text></Pressable></View> : null}
    {!historyLoading && !historyError && history?.items.length === 0 ? <View style={styles.empty}><Text style={styles.emptyTitle}>No calls yet</Text><Text style={styles.stateText}>Your conversations with Asha will appear here.</Text></View> : null}
    {!historyLoading && !historyError ? history?.items.map(item => <CallHistoryCard key={item.id} item={item} onPress={() => router.push({ pathname: '/call-details/[id]', params: { id: item.id } })} />) : null}
    <Text style={styles.note}>₹1 per started minute · Charges are confirmed by Pulse</Text>
  </AppScreen>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  logout: { color: theme.colors.muted, fontWeight: '600', padding: 8 },
  greeting: { gap: 10, marginTop: 22 },
  kicker: { color: theme.colors.primary, fontWeight: '700', fontSize: 12, letterSpacing: 1.2 },
  title: { color: theme.colors.ink, fontSize: 30, fontWeight: '700', letterSpacing: -0.8 },
  body: { color: theme.colors.muted, fontSize: 15, lineHeight: 22 },
  wallet: { backgroundColor: theme.colors.darkSurface, borderRadius: theme.radius.card, padding: 22, marginTop: 5 },
  walletLabel: { color: '#ABC1B8', fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  balanceRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 8 },
  rupee: { color: '#EAF5F0', fontSize: 24, fontWeight: '600' },
  amount: { color: 'white', fontSize: 46, fontWeight: '700', letterSpacing: -1 },
  walletFoot: { color: '#B5C9C1', marginTop: -1, fontSize: 13 },
  addCredit: { position: 'absolute', right: 20, top: 22, backgroundColor: '#29443B', paddingHorizontal: 13, paddingVertical: 10, borderRadius: 12 },
  addText: { color: 'white', fontWeight: '700', fontSize: 13 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  sectionTitle: { color: theme.colors.ink, fontSize: 19, fontWeight: '700' },
  online: { color: theme.colors.primary, fontSize: 12, fontWeight: '700' },
  listenerCard: { backgroundColor: theme.colors.surface, borderRadius: 19, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 13, borderWidth: 1, borderColor: theme.colors.line },
  avatar: { width: 52, height: 52, borderRadius: 18, backgroundColor: theme.colors.mint, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: theme.colors.primary, fontSize: 23, fontWeight: '700' },
  listenerInfo: { flex: 1, gap: 3 },
  name: { color: theme.colors.ink, fontWeight: '700', fontSize: 16 },
  bio: { color: theme.colors.muted, fontSize: 13 },
  arrow: { color: theme.colors.muted, fontSize: 29 },
  note: { textAlign: 'center', color: theme.colors.muted, fontSize: 12 },
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  viewAll: { color: theme.colors.primary, fontSize: 14, fontWeight: '700', padding: 6 },
  stateText: { color: theme.colors.muted, fontSize: 14, lineHeight: 20 },
  empty: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line, padding: 18, borderRadius: 18, gap: 5 },
  emptyTitle: { color: theme.colors.ink, fontSize: 15, fontWeight: '700' },
  errorRow: { gap: 8 },
  retry: { color: theme.colors.primary, fontWeight: '700', paddingVertical: 6 },
});
