import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { AppScreen } from '../components/AppScreen';
import { CallHistoryCard } from '../components/CallHistoryCard';
import { Notice } from '../components/Notice';
import { theme } from '../constants/theme';
import { api } from '../services/api';
import { formatRupees } from '../services/callHistoryFormat';
import type { CallHistoryPage } from '../types/api';

// Keep the first screen compact and make the remainder visible through paging.
const pageSize = 3;

export default function CallHistoryScreen() {
  const [history, setHistory] = useState<CallHistoryPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const loadMoreGuard = useRef(false);

  const loadFirstPage = useCallback(async (isMounted: () => boolean = () => true) => {
    setLoading(true);
    try {
      const result = await api.callHistory(pageSize, 0);
      if (isMounted()) { setHistory(result); setError(''); }
    } catch (cause) {
      if (isMounted()) setError(cause instanceof Error ? cause.message : 'Could not load call history.');
    } finally {
      if (isMounted()) setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    let mounted = true;
    void loadFirstPage(() => mounted);
    return () => { mounted = false; };
  }, [loadFirstPage]));

  async function loadMore() {
    if (!history?.pagination.hasMore || loadMoreGuard.current) return;
    loadMoreGuard.current = true;
    setLoadingMore(true);
    try {
      const result = await api.callHistory(pageSize, history.items.length);
      setHistory(current => current ? { ...result, items: [...current.items, ...result.items] } : result);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load more calls.');
    } finally {
      loadMoreGuard.current = false;
      setLoadingMore(false);
    }
  }

  return <AppScreen>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹</Text></Pressable>
      <Text style={styles.title}>Call History</Text><View style={styles.headerSpacer} />
    </View>
    {history ? <View style={styles.summary}>
      <SummaryItem label="Total calls" value={String(history.summary.totalCalls)} />
      <SummaryItem label="Minutes talked" value={`${history.summary.totalMinutesTalked.toLocaleString('en-IN', { maximumFractionDigits: 2 })} min`} />
      <SummaryItem label="Total spent" value={formatRupees(history.summary.totalAmountSpent)} />
      <SummaryItem label="Completed" value={String(history.summary.completedCalls)} />
    </View> : null}
    <View style={styles.listHead}><Text style={styles.listTitle}>All conversations</Text>{history ? <Text style={styles.count}>Showing {history.items.length} of {history.total_count}</Text> : null}</View>
    {loading && !history ? <View style={styles.center}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading your calls…</Text></View> : null}
    {error ? <View style={styles.errorBox}><Notice message={error} /><Pressable accessibilityRole="button" onPress={() => void loadFirstPage()} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable></View> : null}
    {!loading && !error && history?.items.length === 0 ? <View style={styles.empty}><Text style={styles.emptyTitle}>No calls yet</Text><Text style={styles.muted}>Your call history will appear here after you speak with Asha.</Text></View> : null}
    {history?.items.map(item => <CallHistoryCard key={item.id} item={item} details onPress={() => router.push({ pathname: '/call-details/[id]', params: { id: item.id } })} />)}
    {history?.pagination.hasMore ? <Pressable accessibilityRole="button" disabled={loadingMore} onPress={loadMore} style={styles.loadMore}>
      {loadingMore ? <ActivityIndicator color={theme.colors.primary} /> : <Text style={styles.loadMoreText}>Load {Math.min(pageSize, history.total_count - history.items.length)} more calls</Text>}
    </Pressable> : null}
  </AppScreen>;
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return <View style={styles.summaryItem}><Text style={styles.summaryValue}>{value}</Text><Text style={styles.summaryLabel}>{label}</Text></View>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: 40, height: 40, borderRadius: 14, backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.colors.line },
  backText: { color: theme.colors.ink, fontSize: 30, lineHeight: 34, marginTop: -3 },
  title: { color: theme.colors.ink, fontSize: 23, fontWeight: '700' },
  headerSpacer: { width: 40 },
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  summaryItem: { width: '48%', flexGrow: 1, minWidth: 135, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line, padding: 15, borderRadius: 17, gap: 4 },
  summaryValue: { color: theme.colors.ink, fontSize: 20, fontWeight: '700' },
  summaryLabel: { color: theme.colors.muted, fontSize: 12 },
  listHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  listTitle: { color: theme.colors.ink, fontSize: 18, fontWeight: '700' },
  count: { color: theme.colors.muted, fontSize: 12 },
  center: { alignItems: 'center', padding: 30, gap: 12 },
  muted: { color: theme.colors.muted, fontSize: 14, lineHeight: 20 },
  errorBox: { gap: 8 },
  retry: { alignSelf: 'flex-start', paddingVertical: 5 },
  retryText: { color: theme.colors.primary, fontWeight: '700' },
  empty: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line, padding: 20, borderRadius: 18, gap: 6 },
  emptyTitle: { color: theme.colors.ink, fontSize: 16, fontWeight: '700' },
  loadMore: { minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.mint, borderRadius: 14 },
  loadMoreText: { color: theme.colors.primaryDark, fontWeight: '700' },
});
