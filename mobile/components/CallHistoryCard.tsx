import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from './Avatar';
import { theme } from '../constants/theme';
import { callStatusLabel, formatCallDate, formatCallDuration, formatCallTime, formatRupees } from '../services/callHistoryFormat';
import type { CallHistoryItem } from '../types/api';

export function CallHistoryCard({ item, onPress, details = false }: { item: CallHistoryItem; onPress: () => void; details?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`Call with ${item.listener.name}, ${callStatusLabel(item.status)}, ${formatRupees(item.totalCharged)}`} onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
    <View style={styles.head}>
      <Avatar size={48} />
      <View style={styles.person}>
        <Text style={styles.name}>{item.listener.name}</Text>
        <Text style={styles.date}>{formatCallDate(item.startedAt)} · {formatCallTime(item.startedAt)}</Text>
      </View>
      <View style={[styles.badge, item.status === 'auto_ended' && styles.autoBadge, item.status === 'active' && styles.activeBadge]}>
        <Text style={[styles.badgeText, item.status === 'auto_ended' && styles.autoBadgeText]}>{callStatusLabel(item.status)}</Text>
      </View>
    </View>
    <View style={styles.metrics}>
      <View><Text style={styles.metricLabel}>Duration</Text><Text style={styles.metricValue}>{formatCallDuration(item.durationSeconds)}</Text></View>
      <View style={styles.amount}><Text style={styles.metricLabel}>Charged</Text><Text style={styles.metricValue}>{formatRupees(item.totalCharged)}</Text></View>
    </View>
    {details ? <View style={styles.extra}>
      <Text style={styles.extraText}>Ended {formatCallTime(item.endedAt)}</Text>
      <Text style={styles.callId} numberOfLines={1}>ID {item.id}</Text>
    </View> : null}
  </Pressable>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: theme.colors.surface, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: theme.colors.line, gap: 14 },
  pressed: { opacity: 0.82 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  person: { flex: 1, gap: 4 },
  name: { color: theme.colors.ink, fontSize: 16, fontWeight: '700' },
  date: { color: theme.colors.muted, fontSize: 12 },
  badge: { backgroundColor: theme.colors.mint, borderRadius: theme.radius.pill, paddingHorizontal: 10, paddingVertical: 6 },
  autoBadge: { backgroundColor: '#FFF0E7' },
  activeBadge: { backgroundColor: '#E8F0FF' },
  badgeText: { color: theme.colors.primaryDark, fontSize: 11, fontWeight: '700' },
  autoBadgeText: { color: '#9A4B21' },
  metrics: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: theme.colors.line, paddingTop: 12 },
  amount: { marginLeft: 'auto', alignItems: 'flex-end' },
  metricLabel: { color: theme.colors.muted, fontSize: 11, marginBottom: 3 },
  metricValue: { color: theme.colors.ink, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  extra: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  extraText: { color: theme.colors.muted, fontSize: 12 },
  callId: { flex: 1, color: theme.colors.muted, fontSize: 11, textAlign: 'right' },
});
