// تب تنظیمات: پرووایدر API، مدل، کلید، تست اتصال، داده‌ها
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PROVIDERS, clientConfig, testConnection } from '@/agent/client';
import * as vfs from '@/lib/vfs';
import { ProviderId, useSettings } from '@/state/settings';
import { useChat } from '@/state/chat';
import { colors, font, monoFont, radius } from '@/theme';

const PROVIDER_IDS: ProviderId[] = ['openrouter', 'openai', 'custom'];

const TEMPS = [
  { label: 'دقیق', value: 0.2 },
  { label: 'متعادل', value: 0.4 },
  { label: 'خلاق', value: 0.9 },
];

function Card({ title, icon, children }: { title: string; icon: keyof typeof Ionicons.glyphMap; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Ionicons name={icon} size={16} color={colors.accent} />
        <Text style={styles.cardTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function Field({ label, ...props }: { label: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={styles.input} placeholderTextColor={colors.faint} autoCapitalize="none" autoCorrect={false} {...props} />
    </View>
  );
}

export default function SettingsScreen() {
  const s = useSettings();
  const clearChat = useChat((st) => st.clear);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState('');

  const runTest = async () => {
    setTesting(true);
    setTestResult('');
    try {
      const res = await testConnection(clientConfig(s));
      setTestResult(res);
    } catch (e) {
      setTestResult('❌ ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setTesting(false);
    }
  };

  const resetWorkspace = () =>
    Alert.alert('بازنشانی فضای کاری', 'همهٔ فایل‌ها پاک و نمونه‌های اولیه برمی‌گردند. مطمئنی؟', [
      { text: 'لغو', style: 'cancel' },
      { text: 'بازنشانی', style: 'destructive', onPress: () => vfs.reset() },
    ]);

  const chosenModels = PROVIDERS[s.provider].models;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>تنظیمات</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 12, gap: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {/* پرووایدر */}
        <Card title="ارائه‌دهندهٔ هوش مصنوعی" icon="cloud-outline">
          <View style={styles.chipRow}>
            {PROVIDER_IDS.map((id) => (
              <TouchableOpacity
                key={id}
                style={[styles.chip, s.provider === id && styles.chipActive]}
                onPress={() => s.set({ provider: id })}>
                <Text style={[styles.chipText, s.provider === id && styles.chipTextActive]}>{PROVIDERS[id].label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {s.provider === 'custom' && (
            <Field
              label="Base URL (سازگار با OpenAI)"
              value={s.customBaseUrl}
              onChangeText={(t) => s.set({ customBaseUrl: t })}
              placeholder="https://api.example.com/v1"
              style={[styles.input, { textAlign: 'left' }]}
            />
          )}
          <View style={{ gap: 6 }}>
            <Text style={styles.label}>کلید API</Text>
            <View style={styles.keyRow}>
              <TouchableOpacity onPress={() => setShowKey((v) => !v)} hitSlop={8} style={styles.eyeBtn}>
                <Ionicons name={showKey ? 'eye-off-outline' : 'eye-outline'} size={17} color={colors.muted} />
              </TouchableOpacity>
              <TextInput
                style={[styles.input, { flex: 1, textAlign: 'left' }]}
                value={s.apiKey}
                onChangeText={(t) => s.saveApiKey(t)}
                placeholder={s.provider === 'openrouter' ? 'sk-or-…' : 'sk-…'}
                placeholderTextColor={colors.faint}
                secureTextEntry={!showKey}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
            <Text style={styles.hint}>کلید روی دستگاهت (SecureStore) ذخیره می‌شود و جایی ارسال نمی‌شود جز به همان API.</Text>
          </View>
        </Card>

        {/* مدل */}
        <Card title="مدل" icon="hardware-chip-outline">
          {chosenModels.length > 0 && (
            <View style={styles.chipRow}>
              {chosenModels.map((m) => (
                <TouchableOpacity key={m} style={[styles.chip, s.model === m && styles.chipActive]} onPress={() => s.set({ model: m })}>
                  <Text style={[styles.chipText, s.model === m && styles.chipTextActive, { fontFamily: monoFont, fontSize: 10.5 }]}>{m}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          <Field
            label={chosenModels.length ? 'یا نام مدل دلخواه' : 'نام مدل'}
            value={s.model}
            onChangeText={(t) => s.set({ model: t })}
            placeholder="openai/gpt-4o-mini"
            style={{ textAlign: 'left' }}
          />
          <View style={{ gap: 6 }}>
            <Text style={styles.label}>دمای پاسخ‌دهی</Text>
            <View style={styles.chipRow}>
              {TEMPS.map((t) => (
                <TouchableOpacity
                  key={t.label}
                  style={[styles.chip, s.temperature === t.value && styles.chipActive]}
                  onPress={() => s.set({ temperature: t.value })}>
                  <Text style={[styles.chipText, s.temperature === t.value && styles.chipTextActive]}>
                    {t.label} ({t.value})
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <TouchableOpacity style={styles.testBtn} onPress={runTest} disabled={testing} activeOpacity={0.85}>
            {testing ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="flash" size={15} color="#fff" />}
            <Text style={styles.testBtnText}>تست اتصال</Text>
          </TouchableOpacity>
          {!!testResult && <Text style={styles.testResult}>{testResult}</Text>}
        </Card>

        {/* داده‌ها */}
        <Card title="داده‌ها" icon="albums-outline">
          <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
            <TouchableOpacity style={styles.dataBtn} onPress={clearChat}>
              <Ionicons name="chatbubbles-outline" size={15} color={colors.muted} />
              <Text style={styles.dataBtnText}>پاک‌کردن گفتگو</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.dataBtn, { borderColor: colors.red }]} onPress={resetWorkspace}>
              <Ionicons name="trash-outline" size={15} color={colors.red} />
              <Text style={[styles.dataBtnText, { color: colors.red }]}>بازنشانی فایل‌ها</Text>
            </TouchableOpacity>
          </View>
        </Card>

        {/* درباره */}
        <Card title="دربارهٔ کدفا" icon="information-circle-outline">
          <Text style={styles.about}>
            کدفا 💜 نسخهٔ ۱.۰.۰{'\n'}
            ایجنت کدنویسی فارسی روی موبایل — متن‌باز با مجوز MIT.{'\n'}
            سورس روی گیت‌هاب؛ پول‌ریکویست خوش‌آمد!
          </Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.bgSoft,
    alignItems: 'flex-end',
  },
  title: { color: colors.text, fontSize: 17, fontWeight: '800', fontFamily: font },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 12,
  },
  cardHeader: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7 },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: '800', fontFamily: font },
  chipRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: colors.bgSoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  chipText: { color: colors.muted, fontSize: 11.5, fontWeight: '600', fontFamily: font },
  chipTextActive: { color: colors.accent },
  label: { color: colors.muted, fontSize: 12, fontFamily: font, textAlign: 'right' },
  hint: { color: colors.faint, fontSize: 10.5, fontFamily: font, textAlign: 'right', lineHeight: 17 },
  input: {
    backgroundColor: colors.bgSoft,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 13,
    fontFamily: monoFont,
    textAlign: 'left',
  },
  keyRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eyeBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgSoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  testBtn: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
  },
  testBtnText: { color: '#fff', fontWeight: '700', fontSize: 13, fontFamily: font },
  testResult: { color: colors.muted, fontSize: 12, fontFamily: font, textAlign: 'right', lineHeight: 19, writingDirection: 'rtl' },
  dataBtn: {
    flex: 1,
    flexDirection: 'row-reverse',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: 10,
  },
  dataBtnText: { color: colors.muted, fontSize: 12, fontWeight: '600', fontFamily: font },
  about: { color: colors.muted, fontSize: 12.5, lineHeight: 21, fontFamily: font, textAlign: 'right', writingDirection: 'rtl' },
});
