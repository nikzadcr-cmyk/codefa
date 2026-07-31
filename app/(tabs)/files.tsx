// تب فایل‌ها: مرورگر فایل‌سیستم مجازی + ویرایشگر کد
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as vfs from '@/lib/vfs';
import { useChat } from '@/state/chat';
import { CodeBlock } from '@/components/rich';
import { colors, font, monoFont, radius } from '@/theme';

const EXT_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  js: 'logo-javascript',
  ts: 'logo-javascript',
  html: 'logo-html5',
  css: 'logo-css3',
  md: 'document-text',
  json: 'code-slash',
  py: 'logo-python',
};

function extOf(name: string): string {
  const p = name.split('.');
  return p.length > 1 ? p[p.length - 1].toLowerCase() : '';
}

const fmtSize = (n: number) => (n < 1024 ? `${n} بایت` : `${(n / 1024).toFixed(1)} کیلوبایت`);

interface OpenFile {
  path: string;
  content: string;
  dirty: boolean;
}

export default function FilesScreen() {
  const [cwd, setCwd] = useState('/');
  const [nodes, setNodes] = useState<vfs.FsNode[]>([]);
  const [open, setOpen] = useState<OpenFile | null>(null);
  const [creating, setCreating] = useState<'file' | 'dir' | null>(null);
  const [newName, setNewName] = useState('');
  const [preview, setPreview] = useState(false);

  const reload = useCallback(async () => {
    setNodes(await vfs.list(cwd));
  }, [cwd]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const openNode = async (n: vfs.FsNode) => {
    if (n.type === 'dir') return setCwd(n.path);
    const content = (await vfs.readFile(n.path)) ?? '';
    setPreview(false);
    setOpen({ path: n.path, content, dirty: false });
  };

  const longPressNode = (n: vfs.FsNode) => {
    Alert.alert(n.name, n.type === 'dir' ? 'پوشه' : 'فایل', [
      { text: 'لغو', style: 'cancel' },
      {
        text: 'حذف',
        style: 'destructive',
        onPress: async () => {
          await vfs.remove(n.path);
          reload();
        },
      },
    ]);
  };

  const create = async () => {
    const name = newName.trim();
    if (!name) return;
    const path = vfs.join(cwd, name);
    if (await vfs.exists(path)) {
      Alert.alert('خطا', 'همین نام از قبل وجود دارد.');
      return;
    }
    if (creating === 'dir') await vfs.mkdir(path);
    else await vfs.writeFile(path, '');
    setCreating(null);
    setNewName('');
    reload();
  };

  const save = async () => {
    if (!open) return;
    await vfs.writeFile(open.path, open.content);
    setOpen({ ...open, dirty: false });
  };

  const askAgent = () => {
    const prompt = open
      ? `فایل ${open.path} را بررسی و بهبود بده.`
      : `به پوشهٔ ${cwd} نگاه کن و بگو چه بهترتی اضافه/بهبود کنیم؟`;
    router.push('/');
    setTimeout(() => useChat.getState().send(prompt), 150);
  };

  /* ---------- ویرایشگر ---------- */
  if (open) {
    const ext = extOf(open.path);
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.editorHeader}>
            <TouchableOpacity
              onPress={() => {
                setPreview(false);
                setOpen(null);
              }}
              style={styles.iconBtn}
              hitSlop={8}>
              <Ionicons name="arrow-forward" size={19} color={colors.muted} />
            </TouchableOpacity>
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Text style={styles.editorTitle} numberOfLines={1}>
                {vfs.basename(open.path)}
                {open.dirty ? ' •' : ''}
              </Text>
              <Text style={styles.editorPath} numberOfLines={1}>
                {open.path}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setPreview((v) => !v)} style={[styles.iconBtn, preview && styles.iconBtnActive]} hitSlop={8}>
              <Ionicons name="eye-outline" size={18} color={preview ? colors.accent : colors.muted} />
            </TouchableOpacity>
            <TouchableOpacity onPress={save} style={[styles.iconBtn, open.dirty && styles.saveBtn]} hitSlop={8}>
              <Ionicons name="save-outline" size={18} color={open.dirty ? '#fff' : colors.muted} />
            </TouchableOpacity>
          </View>
          {preview ? (
            <View style={{ flex: 1, padding: 10 }}>
              <CodeBlock code={open.content} lang={ext} />
            </View>
          ) : (
            <TextInput
              style={styles.editor}
              value={open.content}
              onChangeText={(t) => setOpen({ ...open, content: t, dirty: true })}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              textAlignVertical="top"
              placeholder="// این‌جا کد بنویس…"
              placeholderTextColor={colors.faint}
            />
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  /* ---------- مرورگر ---------- */
  const crumbs = ['/', ...cwd.split('/').filter(Boolean)];
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity onPress={() => { setCreating('file'); setNewName(''); }} style={styles.iconBtn} hitSlop={8}>
            <Ionicons name="document-outline" size={18} color={colors.muted} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => { setCreating('dir'); setNewName(''); }} style={styles.iconBtn} hitSlop={8}>
            <Ionicons name="folder-open-outline" size={18} color={colors.muted} />
          </TouchableOpacity>
        </View>
        <Text style={styles.title}>فایل‌ها</Text>
      </View>

      {/* مسیر */}
      <View style={styles.crumbs}>
        {crumbs.map((c, i) => {
          const path = c === '/' ? '/' : '/' + crumbs.slice(1, i + 1).join('/');
          return (
            <TouchableOpacity key={path + i} onPress={() => setCwd(path)} style={styles.crumb}>
              <Text style={[styles.crumbText, i === crumbs.length - 1 && { color: colors.accent }]}>
                {c === '/' ? 'ریشه' : c}
              </Text>
              {i < crumbs.length - 1 && <Ionicons name="chevron-back" size={11} color={colors.faint} />}
            </TouchableOpacity>
          );
        })}
      </View>

      <FlatList
        data={nodes}
        keyExtractor={(n) => n.path}
        contentContainerStyle={{ padding: 10, gap: 6, flexGrow: 1 }}
        ListEmptyComponent={
          <View style={{ alignItems: 'center', marginTop: 60, gap: 8 }}>
            <Ionicons name="folder-open-outline" size={40} color={colors.faint} />
            <Text style={styles.emptyText}>این پوشه خالی است — با دکمه‌های بالا فایل بساز یا از ایجنت بخواه 🪄</Text>
          </View>
        }
        renderItem={({ item }) => {
          const ext = extOf(item.name);
          return (
            <TouchableOpacity style={styles.row} onPress={() => openNode(item)} onLongPress={() => longPressNode(item)} activeOpacity={0.75}>
              <Ionicons name="chevron-back" size={14} color={colors.faint} />
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <Text style={styles.rowName} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.rowMeta}>
                  {item.type === 'dir' ? 'پوشه' : fmtSize(item.size)}
                </Text>
              </View>
              <View style={[styles.rowIcon, item.type === 'dir' && { backgroundColor: colors.yellowSoft }]}>
                <Ionicons
                  name={item.type === 'dir' ? 'folder' : EXT_ICON[ext] ?? 'document'}
                  size={19}
                  color={item.type === 'dir' ? colors.yellow : colors.blue}
                />
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {/* دکمهٔ ایجنت */}
      <TouchableOpacity style={styles.fab} onPress={askAgent} activeOpacity={0.9}>
        <Ionicons name="sparkles" size={20} color="#fff" />
        <Text style={styles.fabText}>ایجنت</Text>
      </TouchableOpacity>

      {/* مودال ساخت فایل/پوشه */}
      <Modal visible={creating !== null} transparent animationType="fade" onRequestClose={() => setCreating(null)}>
        <View style={styles.modalWrap}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{creating === 'dir' ? 'پوشهٔ جدید' : 'فایل جدید'}</Text>
            <TextInput
              style={styles.modalInput}
              value={newName}
              onChangeText={setNewName}
              placeholder={creating === 'dir' ? 'نام پوشه…' : 'مثلاً app.js'}
              placeholderTextColor={colors.faint}
              autoFocus
              onSubmitEditing={create}
            />
            <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
              <TouchableOpacity onPress={create} style={[styles.modalBtn, { backgroundColor: colors.accent }]}>
                <Text style={[styles.modalBtnText, { color: '#fff' }]}>بساز</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setCreating(null)} style={[styles.modalBtn, { backgroundColor: colors.cardAlt }]}>
                <Text style={[styles.modalBtnText, { color: colors.muted }]}>لغو</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  iconBtnActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  saveBtn: { backgroundColor: colors.accent, borderColor: colors.accent },
  crumbs: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  crumb: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  crumbText: { color: colors.muted, fontSize: 12.5, fontFamily: font },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(96,165,250,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowName: { color: colors.text, fontSize: 14, fontWeight: '600', fontFamily: font, maxWidth: 220 },
  rowMeta: { color: colors.faint, fontSize: 11, fontFamily: font },
  emptyText: { color: colors.faint, fontSize: 13, fontFamily: font, textAlign: 'center', lineHeight: 21, paddingHorizontal: 40 },
  fab: {
    position: 'absolute',
    bottom: 18,
    left: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accent,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
    shadowColor: colors.accent,
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  fabText: { color: '#fff', fontWeight: '700', fontSize: 13.5, fontFamily: font },
  modalWrap: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modal: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    width: '100%',
    maxWidth: 360,
    gap: 12,
  },
  modalTitle: { color: colors.text, fontSize: 15, fontWeight: '800', textAlign: 'right', fontFamily: font },
  modalInput: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 14,
    fontFamily: monoFont,
    textAlign: 'left',
  },
  modalBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.md },
  modalBtnText: { fontWeight: '700', fontSize: 13.5, fontFamily: font },
  editorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.bgSoft,
  },
  editorTitle: { color: colors.text, fontSize: 14, fontWeight: '700', fontFamily: monoFont },
  editorPath: { color: colors.faint, fontSize: 10.5, fontFamily: monoFont },
  editor: {
    flex: 1,
    backgroundColor: colors.codeBg,
    color: colors.text,
    fontFamily: monoFont,
    fontSize: 13.5,
    lineHeight: 21,
    padding: 14,
    textAlign: 'left',
    writingDirection: 'ltr',
  },
});
