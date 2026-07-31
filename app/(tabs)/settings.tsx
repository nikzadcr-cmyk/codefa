// تب تنظیمات: همهٔ پرووایدرها + تشخیص خودکار + دریافت مدلها از API + قابلیت‌های مدل
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { clientConfig, fetchModels, fetchOpenRouterCredits, testConnection } from '@/agent/client';
import { detectProviderFromKey, enrichModel, fmtContext, PROVIDER_MAP, PROVIDERS } from '@/agent/providers';
import * as vfs from '@/lib/vfs';
import { ProviderId, useSettings } from '@/state/settings';
import { useChat } from '@/state/chat';
import { colors, font, monoFont, radius } from '@/theme';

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

export default function SettingsScreen() {
  const s = useSettings();
  const clearChat = useChat((st) => st.clear);
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState<'test' | 'models' | null>(null);
  const [result, setResult] = useState('');
  const [detected, setDetected] = useState('');
  const [search, setSearch] = useState('');
  const detectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const spec = PROVIDER_MAP[s.provider];
  const cacheKey = `${s.provider}|${s.customBaseUrl}`;
  const cacheValid = s.modelsCache.length > 0 && s.modelsCacheKey === cacheKey;

  useEffect(() => () => { if (detectTimer.current) clearTimeout(detectTimer.current); }, []);

  const onKeyChange = (t: string) => {
    s.saveApiKey(t);
    const hit = detectProviderFromKey(t);
    if (hit && hit !== s.provider) {
      s.set({ provider: hit, model: PROVIDER_MAP[hit].models[0] ?? s.model });
      setDetected(`✨ خودکار روی ${PROVIDER_MAP[hit].short} تنظیم شد`);
      if (detectTimer.current) clearTimeout(detectTimer.current);
      detectTimer.current = setTimeout(() => setDetected(''), 3200);
    }
  };

  const pickProvider = (id: ProviderId) => {
    if (id === s.provider) return;
    const next = PROVIDER_MAP[id];
    s.set({ provider: id, model: next.models[0] ?? '' });
    setResult('');
  };

  const runAction = async (kind: 'test' | 'models') => {
    setBusy(kind);
    setResult('');
    try {
      const cfg = clientConfig(s);
      if (kind === 'test') {
        const [ok, credit] = await Promise.all([testConnection(cfg), fetchOpenRouterCredits(cfg)]);
        setResult(credit ? ok + '\n' + credit : ok);
      } else {
        const list = await fetchModels(cfg);
        s.setModelsCache(cacheKey, list);
        setResult(`✅ ${list.length} مدل از API دریافت شد — از لیست پایین انتخاب کن.`);
      }
    } catch (e) {
      setResult('❌ ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(null);
    }
  };

  const visibleModels = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = cacheValid ? s.modelsCache : [];
    if (!list.length) return { items: [] as typeof s.modelsCache, total: 0, shown: 0 };
    const filtered = q ? list.filter((m) => m.id.toLowerCase().includes(q)) : list;
    return { items: filtered.slice(0, 42), total: list.length, shown: Math.min(42, filtered.length) };
  }, [cacheValid, s.modelsCache, search]);

  const selectedInfo = useMemo(() => {
    const fromCache = cacheValid ? s.modelsCache.find((m) => m.id === s.model) : undefined;
    return fromCache ?? (s.model ? enrichModel(s.model) : null);
  }, [cacheValid, s.modelsCache, s.model]);

  const resetWorkspace = () =>
    Alert.alert('بازنشانی فضای کاری', 'همهٔ فایل‌ها پاک و نمونه‌های اولیه برمی‌گردند. مطمئنی؟', [
      { text: 'لغو', style: 'cancel' },
      { text: 'بازنشانی', style: 'destructive', onPress: () => vfs.reset() },
    ]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>تنظیمات</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 12, gap: 12, paddingBottom: 44 }} keyboardShouldPersistTaps="handled">
        {/* انتخاب سرویس */}
        <Card title="سرویس هوش مصنوعی — همهٔ دنیا 🌍" icon="planet-outline">
          <View style={styles.providersGrid}>
            {PROVIDERS.map((p) => {
              const active = p.id === s.provider;
              return (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.providerTile, active && { borderColor: p.color, backgroundColor: colors.cardAlt }]}
                  onPress={() => pickProvider(p.id)}
                  activeOpacity={0.8}>
                  {active && (
                    <View style={[styles.checkDot, { backgroundColor: p.color }]}>
                      <Ionicons name="checkmark" size={10} color="#fff" />
                    </View>
                  )}
                  <Text style={{ fontSize: 17 }}>{p.emoji}</Text>
                  <Text style={[styles.providerName, active && { color: colors.text }]} numberOfLines={1}>
                    {p.short}
                  </Text>
                  <View style={[styles.colorBar, { backgroundColor: p.color, opacity: active ? 1 : 0.25 }]} />
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={styles.providerLabel}>{spec.label}</Text>
        </Card>

        {/* اتصال */}
        <Card title="اتصال API" icon="key-outline">
          {spec.editableBaseUrl && (
            <View style={{ gap: 6 }}>
              <Text style={styles.label}>Base URL</Text>
              <TextInput
                style={styles.input}
                value={s.customBaseUrl || spec.baseUrl}
                onChangeText={(t) => s.set({ customBaseUrl: t })}
                placeholder={spec.baseUrl || 'https://api.example.com/v1'}
                placeholderTextColor={colors.faint}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {!!spec.baseUrlHint && <Text style={styles.hint}>{spec.baseUrlHint}</Text>}
            </View>
          )}
          <View style={{ gap: 6 }}>
            <Text style={styles.label}>کلید API {spec.optionalKey ? '(اختیاری)' : ''}</Text>
            <View style={styles.keyRow}>
              <TouchableOpacity onPress={() => setShowKey((v) => !v)} hitSlop={8} style={styles.eyeBtn}>
                <Ionicons name={showKey ? 'eye-off-outline' : 'eye-outline'} size={17} color={colors.muted} />
              </TouchableOpacity>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={s.apiKey}
                onChangeText={onKeyChange}
                placeholder={spec.optionalKey ? '— بدون کلید —' : 'کلید را این‌جا بنويس…'}
                placeholderTextColor={colors.faint}
                secureTextEntry={!showKey}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
            {detected ? <Text style={styles.detected}>{detected}</Text> : null}
            <Text style={styles.hint}>کلید فقط روی دستگاهت ذخیره می‌شود. با چسباندن کلید، سرویس به‌خودی تشخیص داده می‌شود ✨</Text>
          </View>
          <Text style={styles.baseUrlView} selectable numberOfLines={1}>
            {spec.editableBaseUrl ? s.customBaseUrl || spec.baseUrl || '(آدرس خالی)' : spec.baseUrl}
          </Text>
          <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
            <TouchableOpacity style={styles.actionBtn} onPress={() => runAction('test')} disabled={busy !== null} activeOpacity={0.85}>
              {busy === 'test' ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="flash" size={15} color="#fff" />}
              <Text style={styles.actionText}>تست اتصال</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.accent }]}
              onPress={() => runAction('models')}
              disabled={busy !== null}
              activeOpacity={0.85}>
              {busy === 'models' ? <ActivityIndicator color={colors.accent} size="small" /> : <Ionicons name="cloud-download-outline" size={15} color={colors.accent} />}
              <Text style={[styles.actionText, { color: colors.accent }]}>دریافت مدل‌ها از API</Text>
            </TouchableOpacity>
          </View>
          {!!result && <Text style={styles.result}>{result}</Text>}
        </Card>

        {/* مدل */}
        <Card title="مدل" icon="hardware-chip-outline">
          {cacheValid ? (
            <>
              <View style={styles.searchRow}>
                <Ionicons name="search" size={14} color={colors.faint} />
                <TextInput
                  style={styles.searchInput}
                  value={search}
                  onChangeText={setSearch}
                  placeholder={`جستجو بین ${s.modelsCache.length} مدل…`}
                  placeholderTextColor={colors.faint}
                  autoCapitalize="none"
                />
              </View>
              <View style={styles.chipRow}>
                {visibleModels?.items.map((m) => (
                  <TouchableOpacity
                    key={m.id}
                    style={[styles.modelChip, s.model === m.id && styles.chipActive]}
                    onPress={() => s.set({ model: m.id })}>
                    <Text style={[styles.modelChipText, s.model === m.id && { color: colors.accent }]} numberOfLines={1}>
                      {m.id}
                    </Text>
                    {!!m.context && (
                      <View style={[styles.ctxBadge, s.model === m.id && { backgroundColor: colors.accent }]}>
                        <Text style={styles.ctxBadgeText}>{fmtContext(m.context)}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
              {visibleModels && visibleModels.total > visibleModels.shown && (
                <Text style={styles.hint}>و {visibleModels.total - visibleModels.shown} مدل دیگر… با جستجو پیداشون کن.</Text>
              )}
            </>
          ) : (
            <View style={styles.chipRow}>
              {spec.models.map((m) => (
                <TouchableOpacity key={m} style={[styles.modelChip, s.model === m && styles.chipActive]} onPress={() => s.set({ model: m })}>
                  <Text style={[styles.modelChipText, s.model === m && { color: colors.accent }]} numberOfLines={1}>
                    {m}
                  </Text>
                </TouchableOpacity>
              ))}
              {spec.models.length === 0 && (
                <Text style={styles.hint}>با «دریافت مدل‌ها از API» لیست واقعی مدل‌ها رو بگیر، یا دستی بنویس 👇</Text>
              )}
            </View>
          )}
          <View style={{ gap: 6 }}>
            <Text style={styles.label}>نام مدل (دستی)</Text>
            <TextInput
              style={styles.input}
              value={s.model}
              onChangeText={(t) => s.set({ model: t })}
              placeholder="openai/gpt-4o-mini"
              placeholderTextColor={colors.faint}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
          {selectedInfo && (
            <View style={styles.capsBox}>
              <View style={styles.capItem}>
                <Text style={styles.capIcon}>🧠</Text>
                <View>
                  <Text style={styles.capLabel}>کانتکست</Text>
                  <Text style={styles.capValue}>{fmtContext(selectedInfo.context)}</Text>
                </View>
              </View>
              <View style={styles.capItem}>
                <Text style={styles.capIcon}>🛠</Text>
                <View>
                  <Text style={styles.capLabel}>ابزار (ایجنت)</Text>
                  <Text style={[styles.capValue, { color: selectedInfo.tools ? colors.green : colors.faint }]}>
                    {selectedInfo.tools ? 'پشتیبانی' : selectedInfo.tools === false ? 'ندارد' : 'نامشخص'}
                  </Text>
                </View>
              </View>
              <View style={styles.capItem}>
                <Text style={styles.capIcon}>👁</Text>
                <View>
                  <Text style={styles.capLabel}>بینایی</Text>
                  <Text style={[styles.capValue, { color: selectedInfo.vision ? colors.green : colors.faint }]}>
                    {selectedInfo.vision ? 'دارد' : selectedInfo.vision === false ? 'ندارد' : 'نامشخص'}
                  </Text>
                </View>
              </View>
              {!!selectedInfo.note && (
                <View style={styles.capItem}>
                  <Text style={styles.capIcon}>⭐</Text>
                  <View>
                    <Text style={styles.capLabel}>ویژگی</Text>
                    <Text style={styles.capValue}>{selectedInfo.note}</Text>
                  </View>
                </View>
              )}
            </View>
          )}
          <View style={{ gap: 6 }}>
            <Text style={styles.label}>دمای پاسخ‌دهی</Text>
            <View style={styles.chipRow}>
              {TEMPS.map((t) => (
                <TouchableOpacity key={t.label} style={[styles.chip, s.temperature === t.value && styles.chipActive]} onPress={() => s.set({ temperature: t.value })}>
                  <Text style={[styles.chipText, s.temperature === t.value && styles.chipTextActive]}>
                    {t.label} ({t.value})
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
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
            کدفا 💜 نسخهٔ ۱.۱.۱{'\n'}
            ایجنت کدنویسی فارسی روی موبایل — {PROVIDERS.length} سرویس هوش مصنوعی + تشخیص خودکار + ترمینال.{'\n'}
            متن‌باز با مجوز MIT — گیت‌هاب: nikzadcr-cmyk/codefa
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
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 12 },
  cardHeader: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7 },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: '800', fontFamily: font },
  providersGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  providerTile: {
    width: '31%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.bgSoft,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: 11,
    paddingHorizontal: 4,
    position: 'relative',
    overflow: 'hidden',
  },
  providerName: { color: colors.muted, fontSize: 11, fontWeight: '700', fontFamily: font, maxWidth: '100%' },
  colorBar: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 3 },
  checkDot: {
    position: 'absolute',
    top: 5,
    left: 5,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  providerLabel: { color: colors.muted, fontSize: 12, fontFamily: font, textAlign: 'right' },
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
  detected: { color: colors.green, fontSize: 11.5, fontFamily: font, textAlign: 'right' },
  baseUrlView: {
    color: colors.faint,
    fontSize: 11,
    fontFamily: monoFont,
    backgroundColor: colors.codeBg,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    textAlign: 'left',
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
  },
  actionText: { color: '#fff', fontWeight: '700', fontSize: 12.5, fontFamily: font },
  result: { color: colors.muted, fontSize: 12, fontFamily: font, textAlign: 'right', lineHeight: 19 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.bgSoft,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 10,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 13, fontFamily: font, paddingVertical: 9, textAlign: 'right' },
  chipRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7 },
  chip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 10, backgroundColor: colors.bgSoft, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  chipText: { color: colors.muted, fontSize: 11.5, fontWeight: '600', fontFamily: font },
  chipTextActive: { color: colors.accent },
  modelChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: colors.bgSoft,
    borderWidth: 1,
    borderColor: colors.border,
    maxWidth: '100%',
  },
  modelChipText: { color: colors.muted, fontSize: 11, fontFamily: monoFont, flexShrink: 1 },
  ctxBadge: { backgroundColor: colors.border, borderRadius: 5, paddingHorizontal: 4, paddingVertical: 1 },
  ctxBadgeText: { color: '#fff', fontSize: 8.5, fontWeight: '800', fontFamily: monoFont },
  capsBox: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 10,
    backgroundColor: colors.bgSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  capItem: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7, minWidth: '40%' },
  capIcon: { fontSize: 17 },
  capLabel: { color: colors.faint, fontSize: 10, fontFamily: font, textAlign: 'right' },
  capValue: { color: colors.text, fontSize: 12.5, fontWeight: '700', fontFamily: font, textAlign: 'right' },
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
