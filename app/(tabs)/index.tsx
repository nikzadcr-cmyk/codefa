// تب گفتگو با ایجنت کدفا
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { UIMessage, useChat } from '@/state/chat';
import { useSettings } from '@/state/settings';
import { MarkdownText } from '@/components/rich';
import { colors, font, radius } from '@/theme';

const TOOL_LABEL: Record<string, string> = {
  list_files: 'لیست فایل‌ها',
  read_file: 'خواندن فایل',
  write_file: 'نوشتن فایل',
  edit_file: 'ویرایش فایل',
  delete_file: 'حذف فایل',
  run_shell: 'اجرای دستور',
};

const TOOL_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  list_files: 'folder-open-outline',
  read_file: 'document-text-outline',
  write_file: 'create-outline',
  edit_file: 'build-outline',
  delete_file: 'trash-outline',
  run_shell: 'terminal-outline',
};

const SUGGESTIONS = [
  'یه صفحهٔ فرود فارسی با HTML و CSS بساز و در /site ذخیره کن',
  'یه اسکریپت مدیریت کارها (To-Do) با جاوااسکریپت بنویس',
  'محتوای فایل /README.md را بخوان و توضیحش بده',
  'یه بازی حدس عدد توی مرورگر بساز',
];

const fmtTime = (ts?: number) =>
  (ts ? new Date(ts).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }) : '');

function ToolCard({ m }: { m: UIMessage }) {
  const [open, setOpen] = useState(false);
  const running = m.toolStatus === 'running';
  const failed = m.toolStatus === 'error';
  const borderColor = failed ? colors.red : running ? colors.accent : colors.green;
  let argHint = '';
  try {
    const a = JSON.parse(m.toolArgs || '{}');
    argHint = a.path ?? a.command ?? '';
  } catch {}
  return (
    <TouchableOpacity activeOpacity={0.8} onPress={() => setOpen((v) => !v)} style={[styles.toolCard, { borderLeftColor: borderColor }]}>
      <View style={styles.toolRow}>
        {running ? (
          <ActivityIndicator size={14} color={colors.accent} />
        ) : (
          <Ionicons
            name={failed ? 'close-circle' : 'checkmark-circle'}
            size={15}
            color={failed ? colors.red : colors.green}
          />
        )}
        <Ionicons name={TOOL_ICON[m.toolName ?? ''] ?? 'cog-outline'} size={14} color={colors.muted} />
        <Text style={styles.toolTitle}>{TOOL_LABEL[m.toolName ?? ''] ?? m.toolName}</Text>
        <Text style={styles.toolHint} numberOfLines={1}>
          {argHint}
        </Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={13} color={colors.faint} />
      </View>
      {open && !!m.content && (
        <Text style={styles.toolOutput} selectable>
          {m.content.length > 1200 ? m.content.slice(0, 1200) + '\n…' : m.content}
        </Text>
      )}
    </TouchableOpacity>
  );
}

function MessageItem({ m }: { m: UIMessage }) {
  if (m.role === 'tool') return <ToolCard m={m} />;
  if (m.role === 'user') {
    return (
      <View style={styles.userBubble}>
        <Text style={styles.userText}>{m.content}</Text>
        {m.ts ? <Text style={styles.timeUser}>{fmtTime(m.ts)}</Text> : null}
      </View>
    );
  }
  return (
    <View style={styles.assistantBubble}>
      <View style={styles.assistantHeader}>
        <Ionicons name="sparkles" size={13} color={colors.accent} />
        <Text style={styles.assistantName}>کدفا</Text>
        {m.ts ? <Text style={styles.timeHead}>{fmtTime(m.ts)}</Text> : null}
      </View>
      {m.content ? (
        <MarkdownText text={m.content} />
      ) : (
        <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
          <ActivityIndicator size={14} color={colors.accent} />
          <Text style={styles.thinking}>در حال فکر کردن…</Text>
        </View>
      )}
    </View>
  );
}

export default function ChatScreen() {
  const messages = useChat((s) => s.messages);
  const sending = useChat((s) => s.sending);
  const agentMode = useChat((s) => s.agentMode);
  const setAgentMode = useChat((s) => s.setAgentMode);
  const send = useChat((s) => s.send);
  const stop = useChat((s) => s.stop);
  const clear = useChat((s) => s.clear);
  const model = useSettings((s) => s.model);
  const apiKey = useSettings((s) => s.apiKey);
  const hydrated = useSettings((s) => s.hydrated);

  const [input, setInput] = useState('');
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(t);
  }, [messages.length, messages[messages.length - 1]?.content]);

  const submit = (text?: string) => {
    const t = (text ?? input).trim();
    if (!t) return;
    setInput('');
    send(t);
  };

  const confirmClear = () =>
    Alert.alert('گفتگوی جدید', 'همهٔ پیام‌ها پاک شود؟ (فایل‌های فضای کاری می‌مانند)', [
      { text: 'لغو', style: 'cancel' },
      { text: 'پاک کن', style: 'destructive', onPress: clear },
    ]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* سربرگ */}
        <View style={styles.header}>
          <View style={styles.headerSide}>
            <TouchableOpacity onPress={confirmClear} style={styles.iconBtn} hitSlop={8}>
              <Ionicons name="trash-outline" size={19} color={colors.muted} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setAgentMode(!agentMode)}
              style={[styles.iconBtn, agentMode && { backgroundColor: colors.accentSoft, borderColor: colors.accent }]}
              hitSlop={8}>
              <Ionicons name={agentMode ? 'flash' : 'chatbubble-ellipses-outline'} size={18} color={agentMode ? colors.accent : colors.muted} />
            </TouchableOpacity>
          </View>
          <View style={styles.headerTitle}>
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6 }}>
              <LinearGradient colors={['#8E6BFF', '#5B3FE8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.logoDot}>
                <Ionicons name="sparkles" size={14} color="#fff" />
              </LinearGradient>
              <Text style={styles.title}>کدفا</Text>
            </View>
            <Text style={styles.subtitle} numberOfLines={1}>
              {agentMode ? '🤖 حالت ایجنت' : '💬 چت ساده'} · {model || 'بدون مدل'}
            </Text>
          </View>
        </View>

        {/* هشدار کلید */}
        {hydrated && !apiKey && (
          <TouchableOpacity style={styles.keyBanner} onPress={() => router.push('/settings')} activeOpacity={0.85}>
            <Ionicons name="key-outline" size={16} color={colors.yellow} />
            <Text style={styles.keyBannerText}>برای شروع، کلید API را وارد کن</Text>
            <Ionicons name="arrow-back" size={14} color={colors.yellow} />
          </TouchableOpacity>
        )}

        {/* پیام‌ها */}
        <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={styles.messages} keyboardShouldPersistTaps="handled">
          {messages.length === 0 ? (
            <View style={styles.hero}>
              <LinearGradient colors={['#8E6BFF', '#4C2FD6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroLogo}>
                <Ionicons name="sparkles" size={34} color="#fff" />
              </LinearGradient>
              <Text style={styles.heroTitle}>سلام! من کدفام 👋</Text>
              <Text style={styles.heroSub}>
                ایجنت کدنویسی فارسی تو — فایل می‌سازم، کد می‌زنم و توی همین گوشی اجرا می‌کنم.
              </Text>
              <View style={styles.suggestGrid}>
                {SUGGESTIONS.map((s) => (
                  <TouchableOpacity key={s} style={styles.suggest} onPress={() => submit(s)} activeOpacity={0.8}>
                    <Text style={styles.suggestText}>{s}</Text>
                    <Ionicons name="flash-outline" size={13} color={colors.accent} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : (
            messages.map((m) => <MessageItem key={m.id} m={m} />)
          )}
        </ScrollView>

        {/* ورودی */}
        <View style={styles.composer}>
          <TouchableOpacity
            style={[styles.sendWrap, (sending || !input.trim()) && { opacity: sending ? 1 : 0.55 }]}
            onPress={() => (sending ? stop() : submit())}
            disabled={!sending && !input.trim()}
            activeOpacity={0.85}>
            <LinearGradient colors={['#8E6BFF', '#5B3FE8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.sendBtn}>
              {sending ? (
                <Ionicons name="stop" size={18} color="#fff" />
              ) : (
                <Ionicons name="send" size={17} color="#fff" style={{ transform: [{ scaleX: -1 }] }} />
              )}
            </LinearGradient>
          </TouchableOpacity>
          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder="به کدفا بگو چی بسازه…"
            placeholderTextColor={colors.faint}
            multiline
            onSubmitEditing={() => submit()}
            blurOnSubmit={false}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.bgSoft,
  },
  headerSide: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerTitle: { alignItems: 'flex-end', gap: 1 },
  logoDot: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: colors.text, fontSize: 17, fontWeight: '800', fontFamily: font },
  subtitle: { color: colors.muted, fontSize: 11, fontFamily: font, maxWidth: 200, textAlign: 'right' },
  keyBanner: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    margin: 10,
    marginBottom: 0,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: colors.yellowSoft,
    borderWidth: 1,
    borderColor: colors.yellow,
  },
  keyBannerText: { color: colors.yellow, fontFamily: font, flex: 1, textAlign: 'right', fontSize: 13 },
  messages: { padding: 12, paddingBottom: 20, gap: 10 },
  hero: { alignItems: 'center', marginTop: 28, gap: 10 },
  heroLogo: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.accent,
    shadowOpacity: 0.5,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  heroTitle: { color: colors.text, fontSize: 21, fontWeight: '800', fontFamily: font },
  heroSub: {
    color: colors.muted,
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 22,
    fontFamily: font,
    paddingHorizontal: 24,
  },
  suggestGrid: { marginTop: 12, gap: 8, alignSelf: 'stretch' },
  suggest: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
  },
  suggestText: { color: colors.text, fontSize: 13, fontFamily: font, flex: 1, textAlign: 'right', lineHeight: 20 },
  userBubble: {
    alignSelf: 'flex-end',
    maxWidth: '86%',
    backgroundColor: colors.userBubble,
    borderRadius: radius.lg,
    borderBottomLeftRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  userText: { color: colors.text, fontSize: 14.5, lineHeight: 23, textAlign: 'right', writingDirection: 'rtl', fontFamily: font },
  timeUser: { color: 'rgba(230,236,245,0.45)', fontSize: 9, fontFamily: font, alignSelf: 'flex-start', marginTop: 3 },
  timeHead: { color: colors.faint, fontSize: 9.5, fontFamily: font },
  assistantBubble: {
    alignSelf: 'stretch',
    backgroundColor: colors.assistantBubble,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
  },
  assistantHeader: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5 },
  assistantName: { color: colors.accent, fontSize: 12, fontWeight: '700', fontFamily: font },
  thinking: { color: colors.muted, fontSize: 13, fontFamily: font },
  toolCard: {
    alignSelf: 'stretch',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 3,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  toolRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7 },
  toolTitle: { color: colors.text, fontSize: 12.5, fontWeight: '600', fontFamily: font },
  toolHint: { color: colors.faint, fontSize: 11, fontFamily: font, flex: 1, textAlign: 'left' },
  toolOutput: {
    marginTop: 8,
    color: colors.muted,
    fontSize: 11.5,
    fontFamily: font,
    textAlign: 'right',
    writingDirection: 'rtl',
    backgroundColor: colors.codeBg,
    borderRadius: radius.sm,
    padding: 8,
    lineHeight: 18,
  },
  composer: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-end',
    gap: 8,
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bgSoft,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 130,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    color: colors.text,
    fontSize: 14.5,
    fontFamily: font,
    lineHeight: 21,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  sendWrap: { width: 42, height: 42, borderRadius: 14, overflow: 'hidden' },
  sendBtn: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
