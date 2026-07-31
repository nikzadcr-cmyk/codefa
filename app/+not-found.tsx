import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { colors, font } from '@/theme';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'پیدا نشد' }} />
      <View style={styles.container}>
        <Text style={styles.title}>۴۰۴ — این صفحه وجود ندارد 🧭</Text>
        <Link href="/" style={styles.link}>
          برگرد به کدفا
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: colors.bg, gap: 12 },
  title: { fontSize: 17, fontWeight: '800', color: colors.text, fontFamily: font },
  link: { fontSize: 14, color: colors.accent, fontFamily: font },
});
