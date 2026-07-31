// تب ترمینال: شل داخلی + ترمینال SSH واقعی از طریق پل
import { Ionicons } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { exec } from '@/terminal/engine';
import { connectSsh, SshSession, stripAnsi } from '@/terminal/ssh';
import { useSettings } from '@/state/settings';
import { LogLine, useShell } from '@/state/shell';
import { colors, font, monoFont, radius } from '@/theme';

const rid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

function LineView({ l }: { l: LogLine }) {
  if (l.kind === 'cmd')
    return (
      <Text style={styles.lineCmd} selectable>
        <Text style={{ color: colors.accent }}>$ </Text>
        {l.text}
      </Text>
    );
  if (l.kind === 'err') return <Text style={[styles.line, { color: colors.red }]} selectable>{l.text}</Text>;
  if (l.kind === 'sys') return <Text style={[styles.line, { color: colors.faint }]} selectable>{l.text}</Text>;
  return <Text style={styles.line} selectable>{l.text}</Text>;
}

/* ---------------- شل محلی ---------------- */
function LocalTerm() {
  const cwd = useShell((s) => s.cwd);
  const log = useShell((s) => s.log);
  const push = useShell((s) => s.push);
  const setCwd = useShell((s) => s.setCwd);
  const clearLog = useShell((s) => s.clearLog);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const scrollRef = useRef<ScrollView>(null);

  const run = async (cmdText?: string) => {
    const cmd = (cmdText ?? input).trim();
    if (!cmd) return;
    setInput('');
    setHistory((h) => [cmd, ...h.filter((x) => x !== cmd)].slice(0, 30));
    push({ id: rid(), kind: 'cmd', text: cmd, ts: Date.now() });
    const r = await exec(cmd, cwd);
    if (r.clear) clearLog();
    if (r.stdout) push({ id: rid(), kind: 'out', text: r.stdout, ts: Date.now() });
    if (r.stderr) push({ id: rid(), kind: 'err', text: r.stderr, ts: Date.now() });
    if (r.cwd) setCwd(r.cwd);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        ref={scrollRef}
        style={styles.termScroll}
        contentContainerStyle={{ padding: 12, gap: 4 }}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}>
        {log.map((l) => (
          <LineView key={l.id} l={l} />
        ))}
      </ScrollView>
      {history.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.histBar} contentContainerStyle={{ gap: 6, paddingHorizontal: 10, flexDirection: 'row' }}>
          {history.slice(0, 8).map((h) => (
            <TouchableOpacity key={h} style={styles.histChip} onPress={() => run(h)}>
              <Text style={styles.histText} numberOfLines={1}>
                {h}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
      <View style={styles.termInputRow}>
        <TouchableOpacity onPress={() => run()} style={styles.runBtn} hitSlop={6}>
          <Ionicons name="return-down-back" size={16} color="#fff" style={{ transform: [{ scaleX: -1 }] }} />
        </TouchableOpacity>
        <TextInput
          style={styles.termInput}
          value={input}
          onChangeText={setInput}
          placeholder="help"
          placeholderTextColor={colors.faint}
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={() => run()}
        />
        <Text style={styles.prompt}>{cwd === '/' ? '~' : cwd} $</Text>
      </View>
    </View>
  );
}

/* ---------------- ترمینال SSH ---------------- */
function SshTerm() {
  const sshSaved = useSettings((s) => s.ssh);
  const setSsh = useSettings((s) => s.setSsh);
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected'>('idle');
  const [output, setOutput] = useState('');
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const sessionRef = useRef<SshSession | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  const append = (d: string) => {
    setOutput((o) => (o + stripAnsi(d).replace(/\r\n/g, '\n').replace(/\r/g, '\n')).slice(-20000));
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 40);
  };

  const connect = () => {
    setError('');
    setOutput('');
    if (!sshSaved.bridgeUrl.trim() || !sshSaved.host.trim() || !sshSaved.username.trim()) {
      setError('آدرس پل، هاست و نام کاربری الزامی است.');
      return;
    }
    setStatus('connecting');
    sessionRef.current = connectSsh(
      {
        bridgeUrl: sshSaved.bridgeUrl.trim(),
        host: sshSaved.host.trim(),
        port: parseInt(sshSaved.port, 10) || 22,
        username: sshSaved.username.trim(),
        password,
      },
      {
        onReady: () => {
          setStatus('connected');
          append('✅ متصل شد — خوش آمدی!\n');
        },
        onData: append,
        onError: (m) => {
          setError(m);
          setStatus('idle');
        },
        onClose: () => setStatus('idle'),
      },
    );
  };

  const disconnect = () => {
    sessionRef.current?.close();
    sessionRef.current = null;
    setStatus('idle');
  };

  const sendCmd = () => {
    if (!input) return;
    sessionRef.current?.send(input + '\n');
    setInput('');
  };

  if (status !== 'connected') {
    return (
      <ScrollView contentContainerStyle={{ padding: 14, gap: 12 }} keyboardShouldPersistTaps="handled">
        <View style={styles.infoCard}>
          <Ionicons name="server-outline" size={18} color={colors.blue} />
          <Text style={styles.infoText}>
            برای ترمینال واقعی، اسکریپت پل را روی سرورت اجرا کن:{'\n'}
            <Text style={{ color: colors.cyan, fontFamily: monoFont }}>node server/ssh-bridge.js</Text>
            {'\n'}(دستورالعمل کامل در README ریپو)
          </Text>
        </View>
        {(
          [
            ['آدرس پل (ws://…)', 'bridgeUrl', 'ws://192.168.1.10:8787', false],
            ['هاست SSH', 'host', 'example.com یا IP', false],
            ['پورت', 'port', '22', false],
            ['نام کاربری', 'username', 'root', false],
          ] as const
        ).map(([label, key, ph]) => (
          <View key={key} style={{ gap: 6 }}>
            <Text style={styles.label}>{label}</Text>
            <TextInput
              style={styles.fieldInput}
              value={sshSaved[key]}
              onChangeText={(t) => setSsh({ [key]: t })}
              placeholder={ph}
              placeholderTextColor={colors.faint}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType={key === 'port' ? 'number-pad' : 'default'}
            />
          </View>
        ))}
        <View style={{ gap: 6 }}>
          <Text style={styles.label}>رمز عبور</Text>
          <TextInput
            style={styles.fieldInput}
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            placeholderTextColor={colors.faint}
            secureTextEntry
            autoCapitalize="none"
          />
        </View>
        {!!error && (
          <View style={[styles.infoCard, { backgroundColor: colors.redSoft, borderColor: colors.red }]}>
            <Ionicons name="warning-outline" size={16} color={colors.red} />
            <Text style={[styles.infoText, { color: colors.red }]}>{error}</Text>
          </View>
        )}
        <TouchableOpacity style={styles.connectBtn} onPress={connect} disabled={status === 'connecting'} activeOpacity={0.85}>
          {status === 'connecting' ? <ActivityIndicator color="#fff" /> : <Ionicons name="pulse" size={17} color="#fff" />}
          <Text style={styles.connectText}>{status === 'connecting' ? 'در حال اتصال…' : 'اتصال'}</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.sshBar}>
        <TouchableOpacity onPress={disconnect} style={styles.disconnectBtn} hitSlop={8}>
          <Ionicons name="power" size={14} color={colors.red} />
          <Text style={{ color: colors.red, fontSize: 12, fontFamily: font }}>قطع اتصال</Text>
        </TouchableOpacity>
        <Text style={styles.sshBarText}>
          {sshSaved.username}@{sshSaved.host}
        </Text>
      </View>
      <ScrollView ref={scrollRef} style={styles.termScroll} contentContainerStyle={{ padding: 12 }}>
        <Text style={styles.line} selectable>
          {output}
        </Text>
      </ScrollView>
      <View style={styles.termInputRow}>
        <TouchableOpacity onPress={sendCmd} style={styles.runBtn} hitSlop={6}>
          <Ionicons name="return-down-back" size={16} color="#fff" style={{ transform: [{ scaleX: -1 }] }} />
        </TouchableOpacity>
        <TextInput
          style={styles.termInput}
          value={input}
          onChangeText={setInput}
          placeholder="دستور لینوکسی…"
          placeholderTextColor={colors.faint}
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={sendCmd}
        />
        <Ionicons name="server" size={15} color={colors.green} />
      </View>
    </View>
  );
}

/* ---------------- صفحه ---------------- */
export default function TerminalScreen() {
  const [mode, setMode] = useState<'local' | 'ssh'>('local');
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <View style={styles.segment}>
            <TouchableOpacity style={[styles.segBtn, mode === 'local' && styles.segActive]} onPress={() => setMode('local')}>
              <Text style={[styles.segText, mode === 'local' && styles.segTextActive]}>محلی</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.segBtn, mode === 'ssh' && styles.segActive]} onPress={() => setMode('ssh')}>
              <Text style={[styles.segText, mode === 'ssh' && styles.segTextActive]}>SSH</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.title}>ترمینال</Text>
        </View>
        {mode === 'local' ? <LocalTerm /> : <SshTerm />}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.bgSoft,
  },
  title: { color: colors.text, fontSize: 17, fontWeight: '800', fontFamily: font },
  segment: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: 11, padding: 3, gap: 3 },
  segBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8 },
  segActive: { backgroundColor: colors.accent },
  segText: { color: colors.muted, fontSize: 12.5, fontWeight: '600', fontFamily: font },
  segTextActive: { color: '#fff' },
  termScroll: { flex: 1, backgroundColor: colors.codeBg },
  line: { color: colors.text, fontFamily: monoFont, fontSize: 12, lineHeight: 19, textAlign: 'left', writingDirection: 'ltr' },
  lineCmd: { color: colors.text, fontFamily: monoFont, fontSize: 12.5, lineHeight: 20, textAlign: 'left', writingDirection: 'ltr' },
  termInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bgSoft,
  },
  prompt: { color: colors.accent, fontFamily: monoFont, fontSize: 12, maxWidth: 110 },
  termInput: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: colors.text,
    fontFamily: monoFont,
    fontSize: 13,
    textAlign: 'left',
  },
  runBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  histBar: { maxHeight: 40, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bgSoft },
  histChip: {
    backgroundColor: colors.card,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: colors.border,
    alignSelf: 'center',
  },
  histText: { color: colors.muted, fontFamily: monoFont, fontSize: 11, maxWidth: 140 },
  infoCard: {
    flexDirection: 'row-reverse',
    gap: 8,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    alignItems: 'flex-start',
  },
  infoText: { color: colors.muted, fontSize: 12.5, lineHeight: 21, fontFamily: font, flex: 1, textAlign: 'right' },
  label: { color: colors.muted, fontSize: 12, fontFamily: font, textAlign: 'right' },
  fieldInput: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontFamily: monoFont,
    fontSize: 13,
    textAlign: 'left',
  },
  connectBtn: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginTop: 4,
  },
  connectText: { color: '#fff', fontWeight: '700', fontSize: 14, fontFamily: font },
  sshBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: colors.greenSoft,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  disconnectBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  sshBarText: { color: colors.green, fontFamily: monoFont, fontSize: 12 },
});
