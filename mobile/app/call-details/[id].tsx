import { useCallback, useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { AppScreen } from '../../components/AppScreen';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { theme } from '../../constants/theme';
import { api } from '../../services/api';
import { callStatusLabel, formatCallDate, formatCallDuration, formatCallTime, formatRupees } from '../../services/callHistoryFormat';
import type { CallSnapshot, CallHistoryStatus } from '../../types/api';

export default function CallDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const callId = Array.isArray(id) ? id[0] : id;
  const [call, setCall] = useState<CallSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCall = useCallback(async () => {
    if (!callId) { setError('Call ID is missing.'); setLoading(false); return; }
    setLoading(true);
    try { setCall(await api.getCall(callId)); setError(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load call details.'); }
    finally { setLoading(false); }
  }, [callId]);

  useEffect(() => { void loadCall(); }, [loadCall]);

  const historyStatus: CallHistoryStatus = call?.status === 'active'
    ? 'active'
    : call?.endReason === 'manual' ? 'completed'
      : call?.endReason === 'insufficient_balance' ? 'auto_ended' : 'ended';

  return <AppScreen>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹</Text></Pressable>
      <Text style={styles.title}>Call details</Text><View style={styles.headerSpacer} />
    </View>
    {loading && !call ? <View style={styles.center}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading call details…</Text></View> : null}
    {error ? <View style={styles.errorBox}><Notice message={error} /><Button secondary onPress={() => void loadCall()}>Try again</Button></View> : null}
    {call ? <>
      <View style={styles.profile}><Avatar size={76} /><Text style={styles.listener}>{call.listener.name}</Text><View style={styles.badge}><Text style={styles.badgeText}>{callStatusLabel(historyStatus)}</Text></View></View>
      <View style={styles.card}>
        <DetailRow label="Call ID" value={call.id} selectable />
        <DetailRow label="Started" value={`${formatCallDate(call.startedAt)} · ${formatCallTime(call.startedAt)}`} />
        <DetailRow label="Ended" value={call.endedAt ? `${formatCallDate(call.endedAt)} · ${formatCallTime(call.endedAt)}` : call.status === 'active' ? 'Call is still active' : 'Not recorded'} />
        <DetailRow label="Duration" value={formatCallDuration(call.durationSeconds)} />
        <DetailRow label="Total charged" value={formatRupees(call.totalCharged)} />
        <DetailRow label="Starting wallet" value={call.startWalletBalance === null ? 'Not recorded' : formatRupees(call.startWalletBalance)} />
        <DetailRow label="Ending wallet" value={call.endingWalletBalance === null ? 'Not recorded' : formatRupees(call.endingWalletBalance)} />
        <DetailRow label="Termination reason" value={terminationReason(call)} />
        <DetailRow label="Final status" value={callStatusLabel(historyStatus)} last />
      </View>
    </> : null}
  </AppScreen>;
}

function terminationReason(call: CallSnapshot) {
  if (call.endReason === 'manual') return 'You ended the call';
  if (call.endReason === 'insufficient_balance') return 'Wallet could not cover the next started minute';
  return call.status === 'active' ? 'Call is in progress' : 'Not recorded for this call';
}

function DetailRow({ label, value, last = false, selectable = false }: { label: string; value: string; last?: boolean; selectable?: boolean }) {
  return <View style={[styles.detailRow, !last && styles.rowBorder]}>
    <Text style={styles.label}>{label}</Text>
    <Text selectable={selectable} style={[styles.value, selectable && styles.idValue]}>{value}</Text>
  </View>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: 40, height: 40, borderRadius: 14, backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.colors.line },
  backText: { color: theme.colors.ink, fontSize: 30, lineHeight: 34, marginTop: -3 },
  title: { color: theme.colors.ink, fontSize: 22, fontWeight: '700' },
  headerSpacer: { width: 40 },
  center: { alignItems: 'center', padding: 30, gap: 12 },
  muted: { color: theme.colors.muted, fontSize: 14 },
  errorBox: { gap: 12 },
  profile: { alignItems: 'center', gap: 10, paddingVertical: 8 },
  listener: { color: theme.colors.ink, fontSize: 21, fontWeight: '700' },
  badge: { backgroundColor: theme.colors.mint, borderRadius: theme.radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  badgeText: { color: theme.colors.primaryDark, fontSize: 12, fontWeight: '700' },
  card: { backgroundColor: theme.colors.surface, borderRadius: 20, borderWidth: 1, borderColor: theme.colors.line, paddingHorizontal: 17 },
  detailRow: { paddingVertical: 14, gap: 6 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: theme.colors.line },
  label: { color: theme.colors.muted, fontSize: 12 },
  value: { color: theme.colors.ink, fontSize: 14, fontWeight: '600', lineHeight: 20 },
  idValue: { fontSize: 12, fontVariant: ['tabular-nums'] },
});
