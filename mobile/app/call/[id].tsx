import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppScreen } from '../../components/AppScreen';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { theme } from '../../constants/theme';
import { api } from '../../services/api';
import { elapsedSecondsFromStart, estimateServerClockOffset, formatStopwatchDuration } from '../../services/callTimer';
import type { CallSnapshot } from '../../types/api';

export default function CallScreen() {
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(rawId) ? rawId[0] : rawId ?? '';
  const [call, setCall] = useState<CallSnapshot | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [error, setError] = useState('');
  const [ending, setEnding] = useState(false);
  const serverClockOffsetMs = useRef(0);
  const busy = useRef(false);
  const alive = useRef(true);

  const finish = useCallback((snapshot: CallSnapshot) => {
    router.replace({ pathname: '/finished', params: { duration: String(snapshot.elapsedSeconds), charged: String(snapshot.totalCharged), balance: String(snapshot.balance) } });
  }, []);

  const applySnapshot = useCallback((snapshot: CallSnapshot, requestStartedAt: number, responseReceivedAt: number) => {
    serverClockOffsetMs.current = estimateServerClockOffset(snapshot.serverTime, requestStartedAt, responseReceivedAt);
    setCall(snapshot);
    setError('');
    if (snapshot.status === 'ended') {
      setElapsedSeconds(snapshot.elapsedSeconds);
      finish(snapshot);
      return;
    }
    setElapsedSeconds(elapsedSecondsFromStart(snapshot.startedAt, serverClockOffsetMs.current, responseReceivedAt));
  }, [finish]);

  const sync = useCallback(async () => {
    if (busy.current || !id) return;
    busy.current = true;
    const requestStartedAt = Date.now();
    try {
      const snapshot = await api.heartbeat(id);
      if (!alive.current) return;
      applySnapshot(snapshot, requestStartedAt, Date.now());
    } catch (e) {
      if (alive.current) setError(e instanceof Error ? e.message : 'Call status could not be refreshed.');
    } finally {
      busy.current = false;
    }
  }, [applySnapshot, id]);

  useEffect(() => {
    alive.current = true;
    const requestStartedAt = Date.now();
    api.getCall(id)
      .then(snapshot => {
        if (alive.current) applySnapshot(snapshot, requestStartedAt, Date.now());
      })
      .catch(e => {
        if (alive.current) setError(e instanceof Error ? e.message : 'Could not load call.');
      });

    const heartbeatInterval = setInterval(() => { void sync(); }, 15_000);
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void sync();
    });
    return () => {
      alive.current = false;
      clearInterval(heartbeatInterval);
      subscription.remove();
    };
  }, [applySnapshot, id, sync]);

  const startedAt = call?.startedAt;
  const isActive = call?.status === 'active';
  useEffect(() => {
    if (!startedAt || !isActive) return;
    let mounted = true;
    const tick = () => {
      if (mounted) setElapsedSeconds(elapsedSecondsFromStart(startedAt, serverClockOffsetMs.current));
    };
    tick();
    const timerInterval = setInterval(tick, 1_000);
    return () => {
      mounted = false;
      clearInterval(timerInterval);
    };
  }, [isActive, startedAt]);

  async function end() {
    if (ending || !call || call.status !== 'active') return;
    setEnding(true);
    setError('');
    try {
      const snapshot = await api.endCall(id);
      finish(snapshot);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not end call. Try again.');
      setEnding(false);
    }
  }

  return <AppScreen scroll={false}>
    <View style={styles.top}>
      <Text style={styles.label}>PULSE MOCK CALL</Text>
      <View style={styles.pulse}><View style={styles.dot} /><Text style={styles.connected}>{isActive ? 'Connected' : 'Connecting…'}</Text></View>
    </View>
    <View style={styles.center}>
      <Avatar size={132} />
      <Text style={styles.name}>{call?.listener.name ?? 'Asha'}</Text>
      <Text style={styles.subtitle}>is here with you</Text>
      <Text style={styles.timer} accessibilityLabel={`Call duration ${formatStopwatchDuration(elapsedSeconds)}`}>{formatStopwatchDuration(elapsedSeconds)}</Text>
      <Text style={styles.timerLabel}>ELAPSED</Text>
    </View>
    <View style={styles.bottom}>
      <View style={styles.balanceCard}>
        <View><Text style={styles.balanceLabel}>REMAINING BALANCE</Text><Text style={styles.balance}>₹{call?.balance ?? '—'}</Text></View>
        <View style={styles.divider} />
        <View><Text style={styles.balanceLabel}>CHARGED</Text><Text style={styles.balance}>₹{call?.totalCharged ?? '—'}</Text></View>
      </View>
      {error ? <Notice message={error} /> : null}
      <Button onPress={end} loading={ending} disabled={!isActive} destructive>End call</Button>
      <Text style={styles.mock}>Mock call in progress · No audio is being recorded</Text>
    </View>
  </AppScreen>;
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: theme.colors.muted, fontWeight: '700', fontSize: 11, letterSpacing: 1 },
  pulse: { flexDirection: 'row', gap: 7, alignItems: 'center', backgroundColor: theme.colors.mint, borderRadius: 100, paddingHorizontal: 11, paddingVertical: 7 },
  dot: { width: 7, height: 7, backgroundColor: theme.colors.primary, borderRadius: 4 },
  connected: { color: theme.colors.primaryDark, fontWeight: '700', fontSize: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  name: { color: theme.colors.ink, fontSize: 31, fontWeight: '700', marginTop: 12 },
  subtitle: { color: theme.colors.muted, fontSize: 15 },
  timer: { color: theme.colors.ink, fontSize: 54, fontWeight: '300', letterSpacing: 1, marginTop: 30, fontVariant: ['tabular-nums'] },
  timerLabel: { color: theme.colors.muted, fontSize: 10, letterSpacing: 1.5, fontWeight: '700' },
  bottom: { gap: 14, paddingBottom: 12 },
  balanceCard: { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: theme.colors.surface, borderRadius: 18, padding: 18, borderWidth: 1, borderColor: theme.colors.line },
  balanceLabel: { color: theme.colors.muted, fontWeight: '700', fontSize: 10, letterSpacing: 0.8 },
  balance: { color: theme.colors.ink, fontWeight: '700', fontSize: 21, marginTop: 5 },
  divider: { width: 1, backgroundColor: theme.colors.line },
  mock: { textAlign: 'center', color: theme.colors.muted, fontSize: 11 },
});
