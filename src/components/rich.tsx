// رندر مارک‌داون سبک + بلاک کد با رنگ‌بندی سطحی — سبک و سریع برای موبایل
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, font, monoFont, radius } from '@/theme';

const TOKEN_RE =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b\d+(?:\.\d+)?\b)|(\b(?:const|let|var|function|return|if|else|for|while|do|import|export|from|default|class|extends| implements|new|await|async|try|catch|finally|throw|typeof|instanceof|switch|case|break|continue|null|undefined|true|false|this|super|static|get|set|of|in|delete|void|yield|interface|type|enum|namespace|public|private|protected|readonly|abstract|def|print|elif|pass|None|True|False|lambda|with|as|raise|global|not|and|or|is|fn|pub|mut|struct|impl|match|where|use|mod|package|func|go|chan|defer|SELECT|FROM|WHERE|INSERT|UPDATE|DELETE|CREATE|TABLE)\b)/g;

interface Span {
  text: string;
  color?: string;
}

function tokenize(code: string): Span[] {
  const spans: Span[] = [];
  let last = 0;
  code.replace(TOKEN_RE, (match, comment, str, num, kw, offset) => {
    if (offset > last) spans.push({ text: code.slice(last, offset) });
    if (comment) spans.push({ text: match, color: colors.faint });
    else if (str) spans.push({ text: match, color: colors.green });
    else if (num) spans.push({ text: match, color: colors.yellow });
    else if (kw) spans.push({ text: match, color: colors.accent });
    last = offset + match.length;
    return match;
  });
  if (last < code.length) spans.push({ text: code.slice(last) });
  return spans;
}

export function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  const [copied, setCopied] = useState(false);
  const spans = useMemo(() => tokenize(code), [code]);
  const onCopy = async () => {
    await Clipboard.setStringAsync(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <View style={styles.codeBox}>
      <View style={styles.codeHeader}>
        <Text style={styles.codeLang}>{(lang || 'code').trim()}</Text>
        <TouchableOpacity onPress={onCopy} style={styles.copyBtn} hitSlop={8}>
          <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={13} color={copied ? colors.green : colors.muted} />
          <Text style={[styles.copyText, copied && { color: colors.green }]}>{copied ? 'کپی شد' : 'کپی'}</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.codeText} selectable>
        {spans.map((s, i) => (
          <Text key={i} style={s.color ? { color: s.color } : undefined}>
            {s.text}
          </Text>
        ))}
      </Text>
    </View>
  );
}

/** رندر inline: `کد` و **پررنگ** */
function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, i) => {
    const key = `${keyPrefix}-${i}`;
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) {
      return (
        <Text key={key} style={{ fontWeight: '800', color: colors.text }}>
          {p.slice(2, -2)}
        </Text>
      );
    }
    if (p.startsWith('`') && p.endsWith('`') && p.length > 2) {
      return (
        <Text key={key} style={styles.inlineCode}>
          {p.slice(1, -1)}
        </Text>
      );
    }
    return <Text key={key}>{p}</Text>;
  });
}

/** رندر بلاک‌های متنی: تیتر (#)، لیست (-)، پاراگراف */
function renderTextBlock(block: string, key: string): React.ReactNode {
  const lines = block.split('\n');
  return (
    <View key={key}>
      {lines.map((line, i) => {
        const k = `${key}-${i}`;
        const h = line.match(/^(#{1,4})\s+(.*)/);
        if (h) {
          const size = [19, 17, 15.5, 14][Math.min(h[1].length - 1, 3)];
          return (
            <Text key={k} style={[styles.heading, { fontSize: size }]}>
              {renderInline(h[2], k)}
            </Text>
          );
        }
        const li = line.match(/^\s*[-•*]\s+(.*)/);
        if (li) {
          return (
            <Text key={k} style={styles.line}>
              <Text style={{ color: colors.accent }}>• </Text>
              {renderInline(li[1], k)}
            </Text>
          );
        }
        const num = line.match(/^\s*(\d+)[.)]\s+(.*)/);
        if (num) {
          return (
            <Text key={k} style={styles.line}>
              <Text style={{ color: colors.accent }}>{num[1]}. </Text>
              {renderInline(num[2], k)}
            </Text>
          );
        }
        if (!line.trim()) return <View key={k} style={{ height: 6 }} />;
        return (
          <Text key={k} style={styles.line}>
            {renderInline(line, k)}
          </Text>
        );
      })}
    </View>
  );
}

const FENCE_RE = /```([^\n`]*)\n?([\s\S]*?)(?:```|$)/g;

export function MarkdownText({ text }: { text: string }) {
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(FENCE_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) nodes.push(renderTextBlock(text.slice(last, idx), `t${i}`));
    nodes.push(<CodeBlock key={`c${i}`} code={(m[2] ?? '').replace(/\n$/, '')} lang={m[1]} />);
    last = idx + m[0].length;
    i++;
  }
  if (last < text.length) nodes.push(renderTextBlock(text.slice(last), `t${i}`));
  return <View style={{ alignSelf: 'stretch' }}>{nodes}</View>;
}

const styles = StyleSheet.create({
  line: {
    color: colors.text,
    fontSize: 14.5,
    lineHeight: 24,
    textAlign: 'right',
    writingDirection: 'rtl',
    fontFamily: font,
  },
  heading: {
    color: colors.text,
    fontWeight: '800',
    marginTop: 6,
    marginBottom: 2,
    textAlign: 'right',
    writingDirection: 'rtl',
    fontFamily: font,
  },
  inlineCode: {
    fontFamily: monoFont,
    fontSize: 12.5,
    backgroundColor: 'rgba(124,92,255,0.14)',
    color: colors.cyan,
    borderRadius: 5,
    paddingHorizontal: 3,
  },
  codeBox: {
    backgroundColor: colors.codeBg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginVertical: 6,
    overflow: 'hidden',
    alignSelf: 'stretch',
  },
  codeHeader: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  codeLang: { color: colors.faint, fontSize: 11, fontFamily: monoFont },
  copyBtn: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4 },
  copyText: { color: colors.muted, fontSize: 11, fontFamily: font },
  codeText: {
    fontFamily: monoFont,
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.text,
    padding: 12,
    textAlign: 'left',
    writingDirection: 'ltr',
  },
});
