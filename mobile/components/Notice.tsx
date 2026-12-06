import { StyleSheet, Text, View } from 'react-native';
import { theme } from '../constants/theme';

export function Notice({ message, tone = 'error' }: { message: string; tone?: 'error' | 'info' }) {
  return <View accessibilityRole="alert" style={[styles.box, tone === 'info' && styles.info]}><Text style={[styles.text, tone === 'info' && styles.infoText]}>{message}</Text></View>;
}
const styles = StyleSheet.create({ box: { backgroundColor: '#FBEAE7', borderRadius: 12, padding: 14 }, info: { backgroundColor: theme.colors.mint }, text: { color: theme.colors.danger, fontSize: 14, lineHeight: 20 }, infoText: { color: theme.colors.primaryDark } });
