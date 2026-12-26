import { Check, Copy, Sparkles } from "lucide-react";
import React, { useCallback, useMemo, useRef, useState } from "react";

export type EditorLanguage = "tsx" | "ts" | "glsl" | "css" | "json";

interface Token {
  type: "plain" | "comment" | "string" | "keyword" | "number" | "type" | "fn" | "prop" | "punct";
  value: string;
}

const TS_KEYWORDS = new Set([
  "import", "export", "from", "default", "const", "let", "var", "function", "return", "if", "else",
  "for", "while", "switch", "case", "break", "continue", "async", "await", "try", "catch", "finally",
  "throw", "new", "typeof", "instanceof", "as", "type", "interface", "extends", "implements", "true",
  "false", "null", "undefined", "void", "boolean", "number", "string", "unknown", "any", "in", "of"
]);

const GLSL_KEYWORDS = new Set([
  "void", "float", "vec2", "vec3", "vec4", "mat2", "mat3", "mat4", "int", "bool", "uniform",
  "varying", "attribute", "const", "in", "out", "inout", "return", "if", "else", "for", "break",
  "continue", "precision", "highp", "mediump", "lowp", "struct", "true", "false"
]);

const GLSL_BUILTINS = new Set([
  "sin", "cos", "tan", "abs", "min", "max", "clamp", "mix", "smoothstep", "step", "length",
  "normalize", "dot", "cross", "pow", "exp", "log", "sqrt", "floor", "ceil", "fract", "mod",
  "reflect", "refract", "atan", "sign", "fbm2", "aspectUv", "gl_FragColor", "gl_Position"
]);

function tokenizeLine(line: string, lang: EditorLanguage, inBlockComment: boolean): {
  tokens: Token[];
  inBlockComment: boolean;
} {
  const tokens: Token[] = [];
  let i = 0;
  let block = inBlockComment;

  const push = (type: Token["type"], value: string) => {
    if (!value) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.type === type) prev.value += value;
    else tokens.push({ type, value });
  };

  while (i < line.length) {
    if (block) {
      const end = line.indexOf("*/", i);
      if (end === -1) {
        push("comment", line.slice(i));
        return { tokens, inBlockComment: true };
      }
      push("comment", line.slice(i, end + 2));
      i = end + 2;
      block = false;
      continue;
    }

    const ch = line[i]!;
    const next = line[i + 1];

    // Comments
    if ((lang === "ts" || lang === "tsx" || lang === "glsl") && ch === "/" && next === "/") {
      push("comment", line.slice(i));
      return { tokens, inBlockComment: false };
    }
    if ((lang === "ts" || lang === "tsx" || lang === "glsl" || lang === "css") && ch === "/" && next === "*") {
      const end = line.indexOf("*/", i + 2);
      if (end === -1) {
        push("comment", line.slice(i));
        return { tokens, inBlockComment: true };
      }
      push("comment", line.slice(i, end + 2));
      i = end + 2;
      continue;
    }

    // Strings
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === "\\") {
          j += 2;
          continue;
        }
        if (line[j] === quote) {
          j++;
          break;
        }
        j++;
      }
      const lit = line.slice(i, j);
      // JSON property keys: `"key":`
      if (lang === "json" && /^\s*:/.test(line.slice(j))) {
        push("prop", lit);
      } else {
        push("string", lit);
      }
      i = j;
      continue;
    }

    // CSS selectors / properties / hex colors
    if (lang === "css") {
      if (ch === "#" && /[0-9a-fA-F]/.test(next ?? "")) {
        const m = line.slice(i).match(/^#[0-9a-fA-F]{3,8}/);
        if (m) {
          push("number", m[0]);
          i += m[0].length;
          continue;
        }
      }
      if (ch === "@" || ch === "." || ch === "-") {
        const m = line.slice(i).match(/^(@[a-z-]+|--[a-zA-Z0-9-]+|\.[a-zA-Z0-9_-]+)/);
        if (m) {
          push(m[0].startsWith("@") ? "keyword" : m[0].startsWith("--") ? "prop" : "type", m[0]);
          i += m[0].length;
          continue;
        }
      }
    }

    // Numbers
    if (/[0-9]/.test(ch)) {
      const m = line.slice(i).match(/^(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:px|rem|em|%|ms|s|deg|vh|dvh|vw)?)/);
      if (m) {
        push("number", m[0]);
        i += m[0].length;
        continue;
      }
    }

    // Identifiers / keywords
    if (/[a-zA-Z_$]/.test(ch)) {
      const m = line.slice(i).match(/^[a-zA-Z_$][a-zA-Z0-9_$]*/);
      if (m) {
        const word = m[0];
        const after = line.slice(i + word.length);
        if (lang === "glsl") {
          if (GLSL_KEYWORDS.has(word)) push("keyword", word);
          else if (GLSL_BUILTINS.has(word)) push("fn", word);
          else if (/^\s*\(/.test(after)) push("fn", word);
          else push("plain", word);
        } else if (lang === "css") {
          if (/^\s*:/.test(after)) push("prop", word);
          else if (/^\s*\(/.test(after)) push("fn", word);
          else push("plain", word);
        } else if (lang === "json") {
          if (word === "true" || word === "false" || word === "null") push("keyword", word);
          else push("plain", word);
        } else {
          if (TS_KEYWORDS.has(word)) push("keyword", word);
          else if (/^[A-Z]/.test(word)) push("type", word);
          else if (/^\s*\(/.test(after)) push("fn", word);
          else if (ch !== "_" && /^\s*:(?!:)/.test(after)) push("prop", word);
          else push("plain", word);
        }
        i += word.length;
        continue;
      }
    }

    // Punctuation
    if (/[{}()[\];:,=<>+\-*/!?&|]/.test(ch)) {
      push("punct", ch);
      i++;
      continue;
    }

    push("plain", ch);
    i++;
  }

  return { tokens, inBlockComment: block };
}

function highlightCode(source: string, lang: EditorLanguage): Token[][] {
  const lines = source.split("\n");
  let inBlock = false;
  return lines.map((line) => {
    const res = tokenizeLine(line, lang, inBlock);
    inBlock = res.inBlockComment;
    return res.tokens;
  });
}

const LANG_BADGE: Record<EditorLanguage, string> = {
  tsx: "TypeScript JSX",
  ts: "TypeScript",
  glsl: "GLSL Shader",
  css: "CSS",
  json: "JSON"
};

interface CodeEditorProps {
  value: string;
  language: EditorLanguage;
  onChange: (next: string) => void;
  onSaveShortcut?: () => void;
  onCopy?: () => void;
  ariaLabel?: string;
}

export function CodeEditor({
  value,
  language,
  onChange,
  onSaveShortcut,
  onCopy,
  ariaLabel = "插件源代码编辑器"
}: CodeEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const preRef = useRef<HTMLPreElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const [activeLine, setActiveLine] = useState(1);
  const [copied, setCopied] = useState(false);

  const tokenLines = useMemo(() => highlightCode(value, language), [value, language]);
  const lineCount = tokenLines.length;

  const syncScroll = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (preRef.current) {
      preRef.current.scrollTop = ta.scrollTop;
      preRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  }, []);

  const updateActiveLine = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    const pos = ta.selectionStart ?? 0;
    const line = value.slice(0, pos).split("\n").length;
    setActiveLine(line);
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      onSaveShortcut?.();
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      const ta = e.currentTarget;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      if (e.shiftKey) {
        const lineStart = value.lastIndexOf("\n", start - 1) + 1;
        if (value.slice(lineStart, lineStart + 2) === "  ") {
          const next = value.slice(0, lineStart) + value.slice(lineStart + 2);
          onChange(next);
          window.requestAnimationFrame(() => {
            ta.selectionStart = Math.max(lineStart, start - 2);
            ta.selectionEnd = Math.max(lineStart, end - 2);
          });
        }
      } else {
        const next = `${value.slice(0, start)}  ${value.slice(end)}`;
        onChange(next);
        window.requestAnimationFrame(() => {
          ta.selectionStart = start + 2;
          ta.selectionEnd = start + 2;
        });
      }
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      onCopy?.();
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleFormatJson = () => {
    if (language !== "json") return;
    try {
      const formatted = JSON.stringify(JSON.parse(value), null, 2);
      onChange(formatted);
    } catch {
      // leave text untouched when invalid JSON
    }
  };

  return (
    <div className="code-editor-shell">
      <div className="code-editor-meta">
        <div className="code-editor-meta-left">
          <span className="code-lang-pill">{LANG_BADGE[language]}</span>
          <span className="code-stat-text">{lineCount} 行 · {value.length} 字符</span>
          <span className="code-stat-hint">Tab 缩进 · ⌘/Ctrl+S 保存编译</span>
        </div>
        <div className="code-editor-meta-right">
          {language === "json" ? (
            <button type="button" className="code-util-btn" onClick={handleFormatJson}>
              <Sparkles size={12} aria-hidden="true" />
              <span>格式化</span>
            </button>
          ) : null}
          <button type="button" className="code-util-btn" onClick={() => void handleCopy()}>
            {copied ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
            <span>{copied ? "已复制" : "复制"}</span>
          </button>
        </div>
      </div>

      <div className="code-editor-body">
        <div ref={gutterRef} className="code-gutter" aria-hidden="true">
          {tokenLines.map((_, idx) => (
            <span
              key={idx}
              className={`code-ln ${idx + 1 === activeLine ? "is-active" : ""}`}
            >
              {idx + 1}
            </span>
          ))}
        </div>

        <div className="code-stage">
          <pre ref={preRef} className="code-highlight" aria-hidden="true">
            {tokenLines.map((toks, lineIdx) => (
              <div
                key={lineIdx}
                className={`code-line ${lineIdx + 1 === activeLine ? "is-active" : ""}`}
              >
                {toks.length === 0 ? " " : toks.map((tk, ti) => (
                  <span key={ti} className={`tok-${tk.type}`}>
                    {tk.value}
                  </span>
                ))}
              </div>
            ))}
          </pre>

          <textarea
            ref={textareaRef}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            aria-label={ariaLabel}
            className="code-input-overlay"
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              window.requestAnimationFrame(updateActiveLine);
            }}
            onScroll={syncScroll}
            onClick={updateActiveLine}
            onKeyUp={updateActiveLine}
            onKeyDown={handleKeyDown}
          />
        </div>
      </div>
    </div>
  );
}
