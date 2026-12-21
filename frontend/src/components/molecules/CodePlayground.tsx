import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, RotateCcw, Terminal, CheckCircle2, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../../api';
import CodeEditor from './CodeEditor';
import { toSandboxLanguage } from '../../lib/editorLanguage';
import { useCodeDraft } from '../../hooks/useCodeDraft';
import { draftKey, hashDraftSeed } from '../../lib/codeDraft';

interface CodePlaygroundProps {
  initialCode: string;
  language: string;
  expectedOutput?: string;
}

const CodePlayground: React.FC<CodePlaygroundProps> = ({
  initialCode,
  language,
  expectedOutput
}) => {
  const [code, setCode] = useState(initialCode);
  const [output, setOutput] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const draftStorageKey = useMemo(
    () => draftKey('playground', `${language}_${hashDraftSeed(initialCode)}`),
    [language, initialCode]
  );
  const { load: loadDraft, save: saveDraft, clear: clearDraft, savedAt: draftSavedAt } = useCodeDraft(draftStorageKey);
  const hydratedRef = useRef(false);

  // Restore a locally autosaved playground draft when the snippet/language changes.
  useEffect(() => {
    hydratedRef.current = false;
    const saved = loadDraft();
    setCode(saved !== null ? saved : initialCode);
    setOutput([]);
    setIsSuccess(false);
    setRunError(null);
    hydratedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftStorageKey]);

  // Debounced draft autosave (P3-002).
  useEffect(() => {
    if (!hydratedRef.current) return;
    const timer = setTimeout(() => saveDraft(code), 400);
    return () => clearTimeout(timer);
  }, [code, saveDraft]);

  const handleRun = async () => {
    setIsRunning(true);
    setIsSuccess(false);
    setRunError(null);
    setOutput([]);
    try {
      const res = await api.post('/sandbox/run', {
        language: toSandboxLanguage(language),
        code
      });
      const { stdout, stderr, exitCode, timedOut, compileError } = res.data;

      const lines: string[] = [];
      if (stdout) lines.push(...stdout.split('\n'));
      if (stderr) lines.push('', '--- stderr ---', ...stderr.split('\n'));

      if (timedOut) {
        lines.push('', '[Sandbox] Execution timed out (3s limit).');
        setRunError('Execution timed out. Check for infinite loops.');
      } else if (compileError) {
        lines.push('', '[Sandbox] Compilation failed (exit code ' + (exitCode ?? '?') + ').');
        setRunError('Compilation failed. Fix the errors and try again.');
      } else if (exitCode !== 0) {
        lines.push('', '[Sandbox] Process exited with code ' + (exitCode ?? '?') + '.');
      }

      const hasExpected = expectedOutput && stdout && stdout.trim().includes(expectedOutput.trim());
      const cleanStdout = stdout.trim();

      if (expectedOutput && cleanStdout === expectedOutput.trim()) {
        setIsSuccess(true);
      } else if (expectedOutput && hasExpected) {
        setIsSuccess(true);
      } else if (!expectedOutput && exitCode === 0) {
        // No expected output defined → success = clean exit
        setIsSuccess(true);
      }

      setOutput(lines);
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to run code. Please try again.';
      setOutput([msg]);
      setRunError(msg);
    } finally {
      setIsRunning(false);
    }
  };

  const handleReset = () => {
    setCode(initialCode);
    clearDraft();
    setOutput([]);
    setIsSuccess(false);
    setRunError(null);
  };

  return (
    <div className="rounded-2xl border border-nx-border bg-nx-bg overflow-hidden shadow-2xl my-6">
      <div className="bg-nx-surface px-4 py-2 border-b border-nx-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Terminal size={14} className="text-blue-400" />
          <span className="text-[12px] font-black text-nx-text-muted uppercase tracking-widest">
            {language} Interactive Sandbox
          </span>
          {draftSavedAt && (
            <span className="text-[12px] font-semibold text-emerald-500" role="status">
              Draft saved
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <button type="button"
            onClick={handleReset}
            className="p-1.5 hover:bg-nx-raised rounded-lg text-nx-text-muted transition-colors"
            title="Reset Code"
            aria-label="Reset code"
          >
            <RotateCcw size={14} />
          </button>
          <button type="button"
            onClick={handleRun}
            disabled={isRunning}
            className="flex items-center gap-1.5 px-3 py-1 bg-blue-600 hover:bg-blue-700 disabled:bg-nx-raised text-white rounded-lg text-[12px] font-bold transition-all active:scale-95"
          >
            {isRunning ? (
              <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
            ) : (
              <Play size={12} fill="currentColor" />
            )}
            Run Code
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2">
        {/* Editor Area — shared Monaco editor (P3-001) */}
        <div className="p-3 border-r border-nx-border bg-nx-bg">
          <CodeEditor
            value={code}
            onChange={setCode}
            language={language}
            onRun={handleRun}
            height={240}
            ariaLabel={`${language} code editor`}
            className="border-nx-border"
          />
        </div>

        {/* Output Area — overflow-x-auto + break-words so long stdout is never
            clipped (M-046 / RB-05). */}
        <div className="p-4 bg-nx-raised min-h-[150px] font-mono text-[12px] space-y-1 overflow-x-auto">
          <div className="flex items-center gap-2 mb-2 pb-1 border-b border-nx-border">
            <span className="text-nx-text-subtle uppercase font-black tracking-tighter">Console Output</span>
            {isSuccess && (
              <motion.span
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex items-center gap-1 text-emerald-400 font-bold"
              >
                <CheckCircle2 size={10} /> Verified
              </motion.span>
            )}
            {runError && !isSuccess && (
              <motion.span
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex items-center gap-1 text-red-400 font-bold"
              >
                <AlertTriangle size={10} /> Error
              </motion.span>
            )}
          </div>
          <AnimatePresence>
            {output.length === 0 ? (
              <span className="text-slate-700 italic">Click "Run Code" to execute in the sandbox...</span>
            ) : (
              output.map((line, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -5 }}
                  animate={{ opacity: 1, x: 0 }}
                  className={`${line === '--- stderr ---' ? 'text-yellow-500 font-bold' : 'text-nx-text0'} break-words whitespace-pre-wrap`}
                >
                  {line || ' '}
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="bg-nx-surface px-4 py-2 text-[12px] text-nx-text0 border-t border-nx-border flex justify-between">
        <span>Real execution sandbox · 3s timeout · 256 MB heap · run with Ctrl/Cmd+Enter</span>
        <span>Environment: Isolated Process</span>
      </div>
    </div>
  );
};

export default CodePlayground;
