import { useEffect, useRef } from 'react';
import Editor, { loader } from '@monaco-editor/react';
// P6-005 — import only the Monaco core API + the syntax definitions the app
// actually offers. Importing the package root pulled every language definition,
// all language-service workers (TS/CSS/HTML/JSON) and all editor contributions
// into ~15 MB of assets. This keeps the editor lazy chunk small; the remaining
// language definitions are themselves lazy-loaded by Monaco on demand.
import * as monaco from 'monaco-editor/editor/editor.api';
import editorWorker from 'monaco-editor/editor/editor.worker?worker';
import 'monaco-editor/languages/definitions/cpp/register';
import 'monaco-editor/languages/definitions/python/register';
import 'monaco-editor/languages/definitions/javascript/register';
import 'monaco-editor/languages/definitions/typescript/register';
import 'monaco-editor/languages/definitions/html/register';
import 'monaco-editor/languages/definitions/css/register';
import 'monaco-editor/languages/definitions/sql/register';
import 'monaco-editor/languages/definitions/java/register';
import 'monaco-editor/languages/definitions/markdown/register';
// Minimal editing conveniences without pulling the full contrib catalog.
import 'monaco-editor/editor/browser/coreCommands';
import 'monaco-editor/editor/contrib/find/browser/findController';
import 'monaco-editor/editor/contrib/bracketMatching/browser/bracketMatching';
import 'monaco-editor/editor/contrib/comment/browser/comment';
import 'monaco-editor/editor/contrib/indentation/browser/indentation';
import 'monaco-editor/editor/contrib/clipboard/browser/clipboard';
import 'monaco-editor/editor/contrib/cursorUndo/browser/cursorUndo';
import 'monaco-editor/editor/contrib/wordOperations/browser/wordOperations';
import 'monaco-editor/editor/contrib/toggleTabFocusMode/browser/toggleTabFocusMode';
import { useTheme } from '../../context/ThemeContext';
import { toMonacoLanguage } from '../../lib/editorLanguage';

// Bundle Monaco locally (no runtime CDN dependency) with Vite workers.
loader.config({ monaco });

(self as any).MonacoEnvironment = {
  getWorker() {
    return new editorWorker();
  },
};

export interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  /** Language label or Monaco id (mapped via toMonacoLanguage). */
  language?: string;
  /** Accessible name for the editor. */
  ariaLabel?: string;
  height?: number | string;
  readOnly?: boolean;
  className?: string;
  /** Invoked on Ctrl/Cmd+Enter. */
  onRun?: () => void;
}

/**
 * Shared Monaco editor component (P3-001): syntax highlighting, line numbers,
 * auto-indent, bracket matching, app theme sync, Ctrl/Cmd+Enter run shortcut,
 * aria label, responsive layout, and a loading fallback.
 */
const CodeEditor = ({
  value,
  onChange,
  language,
  ariaLabel = 'Code editor',
  height = 256,
  readOnly = false,
  className = '',
  onRun,
}: CodeEditorProps) => {
  const { theme } = useTheme();
  const onRunRef = useRef(onRun);
  useEffect(() => {
    onRunRef.current = onRun;
  }, [onRun]);

  const monacoLanguage = toMonacoLanguage(language);

  return (
    <div className={`overflow-hidden rounded-xl border border-nx-border bg-nx-bg ${className}`}>
      <Editor
        height={height}
        language={monacoLanguage}
        value={value}
        onChange={(next) => onChange(next ?? '')}
        theme={theme === 'light' ? 'vs' : 'vs-dark'}
        loading={
          <div className="flex h-full items-center justify-center text-xs text-nx-text-muted">
            Loading editor…
          </div>
        }
        onMount={(editor, monacoInstance) => {
          editor.addCommand(monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.Enter, () => {
            onRunRef.current?.();
          });
        }}
        options={{
          readOnly,
          ariaLabel,
          minimap: { enabled: false },
          fontSize: 13,
          lineNumbers: 'on',
          automaticLayout: true,
          tabSize: 2,
          insertSpaces: true,
          wordWrap: 'on',
          scrollBeyondLastLine: false,
          padding: { top: 12, bottom: 12 },
          fontFamily: "'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace",
          bracketPairColorization: { enabled: true },
          autoClosingBrackets: 'always',
          quickSuggestions: false,
          scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
        }}
      />
    </div>
  );
};

export default CodeEditor;
