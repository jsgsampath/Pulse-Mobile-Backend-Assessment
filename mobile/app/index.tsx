import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Brand } from '../components/Brand';
import { api } from '../services/api';
import { theme } from '../constants/theme';

export default function SplashScreen() {
  useEffect(() => { api.hasSession().then(active => router.replace(active ? '/home' : '/login')).catch(() => router.replace('/login')); }, []);
  return <View style={styles.container}><Brand /><Text style={styles.subtitle}>A little more human, one call at a time.</Text><ActivityIndicator color={theme.colors.primary} /></View>;
}
const styles = StyleSheet.create({ container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.background, gap: 18 }, subtitle: { color: theme.colors.muted, fontSize: 15 } });
