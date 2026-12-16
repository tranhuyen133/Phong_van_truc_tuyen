'use client';

import { useEffect, useRef } from 'react';
import type { EditorView } from '@codemirror/view';
import type { CodeLanguage } from '@/lib/api';

/**
 * Editor CodeMirror 6 (spec vong-code, câu hỏi mở 1). Thư viện được nạp bằng `import()` khi editor hiện lần đầu,
 * nên chỉ phòng code tải gói này (tách gói), các trang khác không tải.
 * Màu lấy từ design token qua biến CSS (`--color-code-surface`…), không đặt màu riêng.
 */
export function CodeEditor({
  value,
  onChange,
  language,
  readOnly = false,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  language: CodeLanguage;
  readOnly?: boolean;
  label: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  // Giữ hàm onChange mới nhất mà không phải dựng lại editor mỗi lần render.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  const initial = useRef(value);

  useEffect(() => {
    let destroyed = false;
    void (async () => {
      const [{ basicSetup }, { EditorView: View }, { EditorState }, { HighlightStyle, syntaxHighlighting }, { tags }, lang] = await Promise.all([
        import('codemirror'),
        import('@codemirror/view'),
        import('@codemirror/state'),
        import('@codemirror/language'),
        import('@lezer/highlight'),
        language === 'python'
          ? import('@codemirror/lang-python').then((m) => m.python())
          : import('@codemirror/lang-javascript').then((m) => m.javascript()),
      ]);
      if (destroyed || !host.current) return;
      const theme = View.theme(
        {
          '&': { backgroundColor: 'var(--color-code-surface)', color: 'var(--color-on-code-surface)', height: '100%' },
          '.cm-content': { fontFamily: 'var(--font-mono)', caretColor: 'var(--color-on-code-surface)' },
          '.cm-gutters': { backgroundColor: 'var(--color-code-surface)', color: 'var(--color-outline)', border: 'none' },
          '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'transparent' },
          '&.cm-focused': { outline: 'none' },
          '.cm-scroller': { overflow: 'auto' },
        },
        { dark: true },
      );
      // Màu cú pháp cho nền tối, chỉ dùng token (bảng màu mặc định của CodeMirror dành cho nền sáng, đọc không được).
      const highlight = HighlightStyle.define([
        { tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword, tags.operatorKeyword], color: 'var(--color-accent)' },
        { tag: [tags.function(tags.variableName), tags.function(tags.definition(tags.variableName))], color: 'var(--color-accent-container)' },
        { tag: [tags.string, tags.special(tags.string)], color: 'var(--color-success)' },
        { tag: [tags.number, tags.bool, tags.null], color: 'var(--color-success-container)' },
        { tag: tags.comment, color: 'var(--color-outline)', fontStyle: 'italic' },
      ]);
      view.current = new View({
        parent: host.current,
        state: EditorState.create({
          doc: initial.current,
          extensions: [
            basicSetup,
            lang,
            theme,
            // Đặt sau basicSetup và có độ ưu tiên cao hơn bảng màu mặc định.
            syntaxHighlighting(highlight),
            EditorState.readOnly.of(readOnly),
            View.editable.of(!readOnly),
            View.contentAttributes.of({ 'aria-label': label }),
            View.updateListener.of((u) => {
              if (u.docChanged) onChangeRef.current(u.state.doc.toString());
            }),
          ],
        }),
      });
    })();
    return () => {
      destroyed = true;
      view.current?.destroy();
      view.current = null;
    };
    // Dựng lại khi đổi ngôn ngữ hoặc khóa/mở; nội dung đồng bộ ở effect dưới.
  }, [language, readOnly, label]);

  // Nội dung đổi từ ngoài (ví dụ nộp bài xong hiện code đã nộp): ghi đè vào editor.
  useEffect(() => {
    initial.current = value;
    const v = view.current;
    if (v && v.state.doc.toString() !== value) {
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
    }
  }, [value]);

  return <div ref={host} className="h-full min-h-80 overflow-hidden text-body-md" data-readonly={readOnly || undefined} />;
}
