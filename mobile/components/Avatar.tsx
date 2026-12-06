import { StyleSheet, Text, View } from 'react-native';
import { theme } from '../constants/theme';

export function Avatar({ size = 112 }: { size?: number }) {
  return <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]} accessibilityLabel="Asha avatar placeholder"><Text style={{ fontSize: size * 0.36 }}>☺</Text></View>;
}
const styles = StyleSheet.create({ avatar: { backgroundColor: '#DFECE7', alignItems: 'center', justifyContent: 'center', borderWidth: 5, borderColor: 'white' } });
