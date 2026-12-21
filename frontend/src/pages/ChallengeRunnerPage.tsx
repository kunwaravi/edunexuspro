import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import BackButton from '../components/atoms/BackButton';
import { ChevronRight, Play, RotateCcw, Terminal, CheckCircle2, XCircle, Check, AlertTriangle, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { useGoBack } from '../hooks/useGoBack';
import { useUI } from '../context/UIContext';
import PageContainer from '../components/layout/PageContainer';
import Card from '../components/atoms/Card';
import Spinner from '../components/atoms/Spinner';
import CodeEditor from '../components/molecules/CodeEditor';
import WorkspaceLayout from '../components/layout/WorkspaceLayout';
import { useCodeDraft } from '../hooks/useCodeDraft';
import { draftKey } from '../lib/codeDraft';

// --- Backend shapes ---
interface ChallengeModule {
  id: number;
  week: number;
  title: string;
}

interface Challenge {
  id: number;
  courseId: string;
  moduleId: number;
  title: string;
  dashedName: string;
  challengeType: 'HTML' | 'CSS' | 'JavaScript' | 'Python' | 'SQL';
  description: string;
  instructions: string;
  seedCode: string;
  order: number;
  isPublished: boolean;
  hints?: string[];
  module: ChallengeModule;
}

interface ChallengeTestResult {
  name: string;
  pass: boolean;
  message?: string;
}

interface RunTestOutcome {
  passed: boolean;
  passedCount: number;
  totalCount: number;
  tests: ChallengeTestResult[];
  stdout: string;
}

const TYPE_BADGE: Record<string, { label: string; cls: string }> = {
  HTML: { label: 'HTML', cls: 'bg-amber-500/10 border-amber-500/30 text-amber-400' },
  CSS: { label: 'CSS', cls: 'bg-blue-500/10 border-blue-500/30 text-blue-400' },
  JavaScript: { label: 'JavaScript', cls: 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400' },
  Python: { label: 'Python', cls: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' },
  SQL: { label: 'SQL', cls: 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400' }
};

// For SQL challenges the seedCode is the DB bootstrap the runner applies before
// the student query — it must NOT be dumped into the editor as starter code.
const SQL = 'SQL';

const ChallengeRunnerPage: React.FC = () => {
  const { challengeId } = useParams<{ challengeId: string }>();
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const goBack = useGoBack();
  const { addToast } = useUI();

  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [code, setCode] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [result, setResult] = useState<RunTestOutcome | null>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const { load: loadDraft, save: saveDraft, clear: clearDraft, savedAt: draftSavedAt } = useCodeDraft(challengeId ? draftKey('challenge', challengeId) : null);
  const hydratedRef = useRef(false);


  useEffect(() => {
    let cancelled = false;
    hydratedRef.current = false;
    setLoading(true);
    setLoadError(null);
    api
      .get(`/challenges/${challengeId}`)
      .then((res) => {
        if (cancelled) return;
        const c: Challenge = res.data;
        setChallenge(c);
        setHintsShown(0);
        // HTML/CSS/JS/Python start from the seed; SQL starts blank (query authored by the student).
        const baseCode = c.challengeType === SQL ? '' : c.seedCode;
        // P3-002: restore an autosaved local draft if present.
        const saved = loadDraft();
        setCode(saved !== null ? saved : baseCode);
        hydratedRef.current = true;
      })
      .catch((err: any) => {
        if (!cancelled) {
          setLoadError(err.response?.data?.message || 'Failed to load challenge. Please try again.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [challengeId, loadDraft]);

  // Debounced autosave of the student's draft per challenge.
  useEffect(() => {
    if (!challenge || !hydratedRef.current) return;
    const timer = setTimeout(() => saveDraft(code), 400);
    return () => clearTimeout(timer);
  }, [code, challenge, saveDraft]);

  const handleRun = async () => {
    if (!challenge) return;
    setIsRunning(true);
    setRunError(null);
    setResult(null);
    try {
      const res = await api.post(`/challenges/${challenge.id}/run-test`, { code });
      const outcome: RunTestOutcome = res.data;
      setResult(outcome);
      if (outcome.passed) {
        // The backend records completion + XP + progress server-side on all-pass;
        // pull the fresh user (points / progresses) into context + localStorage.
        await refreshUser();
        addToast('All tests passed! Challenge completed.', 'success');
      }
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        (err.response?.status === 429 ? 'Too many runs — please wait a minute.' : 'Failed to run tests. Please try again.');
      setRunError(msg);
      addToast(msg, 'error');
    } finally {
      setIsRunning(false);
    }
  };

  const handleReset = () => {
    if (!challenge) return;
    setCode(challenge.challengeType === SQL ? '' : challenge.seedCode);
    clearDraft();
    setResult(null);
    setRunError(null);
  };

  if (loading) {
    return (
      <PageContainer maxWidth="max-w-4xl" className="py-6">
        <div className="flex justify-center items-center h-64">
          <Spinner />
        </div>
      </PageContainer>
    );
  }

  if (loadError || !challenge) {
    return (
      <PageContainer maxWidth="max-w-4xl" className="py-6">
        <Card className="p-6 border-red-500/30 bg-red-500/5">
          <p className="text-sm text-red-400 font-bold">{loadError || 'Challenge not found.'}</p>
          <button type="button"
            onClick={goBack}
            className="mt-3 px-4 py-2 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-red-300 text-[12px] font-bold transition"
          >
            Go Back
          </button>
        </Card>
      </PageContainer>
    );
  }

  const badge = TYPE_BADGE[challenge.challengeType] || { label: challenge.challengeType, cls: 'bg-slate-500/10 border-slate-500/30 text-nx-text-muted' };
  const allPassed = result?.passed === true;

  return (
    <PageContainer maxWidth="max-w-7xl" className="py-6 space-y-6">
      {/* Breadcrumbs */}
      <nav className="flex flex-wrap items-center gap-1.5 text-[12px] font-semibold text-nx-text0">
        <Link to="/dashboard" className="hover:text-blue-400 transition-colors">Dashboard</Link>
        <ChevronRight size={10} className="text-slate-800 shrink-0" />
        <Link to={`/course/${challenge.courseId}`} className="hover:text-blue-400 transition-colors truncate max-w-[160px]">
          {challenge.courseId}
        </Link>
        <ChevronRight size={10} className="text-slate-800 shrink-0" />
        <Link to={`/course/${challenge.courseId}/challenges`} className="hover:text-blue-400 transition-colors">
          Challenges
        </Link>
        <ChevronRight size={10} className="text-slate-800 shrink-0" />
        <span className="text-amber-400 truncate max-w-[220px]">{challenge.title}</span>
      </nav>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className={`text-[12px] font-bold px-2 py-1 rounded-md border shrink-0 ${badge.cls}`}>
            {badge.label}
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold text-nx-text leading-tight truncate">{challenge.title}</h1>
            <p className="text-[12px] text-nx-text-muted font-semibold">
              Chapter {challenge.module.week} · {challenge.module.title}
            </p>
          </div>
        </div>
        <BackButton />
      </div>

      {/* Split-pane workspace: instructions | editor + output/tests (P3-002) */}
      <WorkspaceLayout
        instructions={
          <div className="space-y-5">
            <div>
              <h2 className="text-[12px] font-extrabold tracking-tight text-blue-400 mb-2">Description</h2>
              <div className="prose prose-invert prose-sm max-w-none text-nx-text leading-relaxed break-words [&_pre]:overflow-x-auto [&_pre]:max-w-full [&_pre]:whitespace-pre [&_table]:block [&_table]:overflow-x-auto [&_table]:whitespace-nowrap">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{challenge.description}</ReactMarkdown>
              </div>
            </div>
            <div className="pt-4 border-t border-nx-border">
              <h2 className="text-[12px] font-extrabold tracking-tight text-emerald-400 mb-2">Your Task</h2>
              <div className="prose prose-invert prose-sm max-w-none text-nx-text leading-relaxed break-words [&_pre]:overflow-x-auto [&_pre]:max-w-full [&_pre]:whitespace-pre [&_table]:block [&_table]:overflow-x-auto [&_table]:whitespace-nowrap">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{challenge.instructions}</ReactMarkdown>
              </div>
            </div>
            {Array.isArray(challenge.hints) && challenge.hints.length > 0 && (
              <div className="pt-4 border-t border-nx-border space-y-2">
                <h2 className="text-[12px] font-extrabold tracking-tight text-amber-400">Hints</h2>
                {challenge.hints.slice(0, hintsShown).map((hint, i) => (
                  <p key={i} className="text-xs text-amber-100/90 bg-amber-500/5 border border-amber-500/20 rounded-lg p-3 leading-relaxed">
                    <span className="font-black text-amber-400">Hint {i + 1}:</span> {hint}
                  </p>
                ))}
                {hintsShown < challenge.hints.length ? (
                  <button type="button"
                    onClick={() => setHintsShown((n) => Math.min(n + 1, challenge.hints!.length))}
                    className="px-3 py-1.5 rounded-lg border border-amber-500/30 text-amber-300 hover:bg-amber-500/10 text-[12px] font-bold transition"
                  >
                    Show Hint ({hintsShown + 1}/{challenge.hints.length})
                  </button>
                ) : (
                  <p className="text-[12px] text-nx-text0 uppercase font-bold tracking-wider">All hints shown</p>
                )}
              </div>
            )}
          </div>
        }
        editor={
          <div>
            <div className="bg-nx-surface px-4 py-2 border-b border-nx-border flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Terminal size={14} className="text-blue-400 shrink-0" />
                <span className="text-[12px] font-black text-nx-text-muted uppercase tracking-widest truncate">
                  {challenge.challengeType} Solution
                </span>
                {draftSavedAt && (
                  <span className="text-[12px] font-semibold text-emerald-500 shrink-0" role="status">
                    Draft saved
                  </span>
                )}
              </div>
              <div className="flex gap-2 shrink-0">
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
                  className="flex items-center gap-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 disabled:bg-nx-raised text-white rounded-lg text-[12px] font-bold transition-all active:scale-95"
                >
                  {isRunning ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Play size={12} fill="currentColor" />
                  )}
                  Run Tests
                </button>
              </div>
            </div>
            <div className="p-3 bg-nx-bg">
              <CodeEditor
                value={code}
                onChange={setCode}
                language={challenge.challengeType}
                onRun={handleRun}
                height={360}
                ariaLabel={`${challenge.title} code editor`}
              />
            </div>
          </div>
        }
        output={
          <div className="p-4 space-y-3">
            <AnimatePresence mode="wait">
              {runError && (
                <motion.div
                  key="error"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 flex items-center gap-3"
                >
                  <AlertTriangle size={16} className="text-red-400 shrink-0" />
                  <p className="text-sm text-red-300 font-bold">{runError}</p>
                </motion.div>
              )}

              {!runError && !result && (
                <div key="idle" className="rounded-xl border border-nx-border bg-nx-surface p-4 text-xs text-nx-text0">
                  Run tests to see per-test results and console output here.
                </div>
              )}

              {result && !runError && (
                <motion.div
                  key="result"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={`rounded-2xl border overflow-hidden ${
                    allPassed ? 'border-emerald-500/40 bg-emerald-500/[0.04]' : 'border-nx-border bg-nx-bg'
                  }`}
                >
                  {/* Overall verdict */}
                  <div className={`px-4 py-3 flex items-center justify-between gap-3 border-b ${
                    allPassed ? 'border-emerald-500/20 bg-emerald-500/10' : 'border-nx-border bg-nx-surface'
                  }`}>
                    <div className="flex items-center gap-3">
                      {allPassed ? (
                        <motion.span initial={{ scale: 0.6 }} animate={{ scale: 1 }} className="flex items-center gap-2 text-emerald-400">
                          <CheckCircle2 size={18} />
                          <span className="text-xs font-bold">All Tests Passed</span>
                        </motion.span>
                      ) : (
                        <span className="flex items-center gap-2 text-amber-400">
                          <XCircle size={18} />
                          <span className="text-xs font-bold">Some Tests Failed</span>
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-black text-nx-text">
                      {result.passedCount} / {result.totalCount} passed
                    </span>
                  </div>

                  {/* Per-test results */}
                  <div className="p-4 space-y-2">
                    {result.tests.map((test, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className={`flex items-start gap-2.5 p-2.5 rounded-lg border ${
                          test.pass ? 'border-emerald-500/15 bg-emerald-500/[0.04]' : 'border-red-500/15 bg-red-500/[0.04]'
                        }`}
                      >
                        {test.pass ? (
                          <Check size={14} className="text-emerald-400 mt-0.5 shrink-0" />
                        ) : (
                          <XCircle size={14} className="text-red-400 mt-0.5 shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className={`font-mono text-[12px] leading-relaxed break-words ${test.pass ? 'text-nx-text-muted' : 'text-red-300'}`}>
                            {test.name}
                          </p>
                          {!test.pass && test.message && (
                            <p className="text-[12px] text-red-400/80 font-bold mt-0.5 break-words">{test.message}</p>
                          )}
                        </div>
                      </motion.div>
                    ))}

                    {result.stdout && (
                      <div className="mt-3 pt-3 border-t border-nx-border">
                        <span className="text-[12px] font-bold text-nx-text-subtle">Console Output</span>
                        <pre className="mt-1.5 bg-nx-surface border border-nx-border rounded-lg p-3 text-cyan-300/90 font-mono text-[12px] leading-relaxed whitespace-pre-wrap break-words overflow-x-auto max-h-48 overflow-y-auto">
                          {result.stdout}
                        </pre>
                      </div>
                    )}
                  </div>

                  {allPassed && (
                    <div className="px-4 py-3 bg-emerald-500/10 border-t border-emerald-500/20 flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-emerald-300 text-[12px] font-bold">
                        <CheckCircle2 size={14} /> Challenge complete — progress & XP updated
                      </span>
                      <button type="button"
                        onClick={() => navigate(`/course/${challenge.courseId}/challenges`)}
                        className="flex items-center gap-2 text-emerald-300 hover:text-nx-text transition text-[12px] font-bold bg-emerald-600/20 hover:bg-emerald-600/40 border border-emerald-500/30 px-3 py-1.5 rounded-lg cursor-pointer"
                      >
                        Next Challenge <ChevronRight size={12} />
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        }
        footer={
          <div className="px-4 py-2 text-[12px] text-nx-text0 flex flex-wrap justify-between gap-2">
            <span>Sandboxed auto-grader · assertion tests · 3s timeout · run with Ctrl/Cmd+Enter</span>
            <span>Pass all tests to complete (+10 XP)</span>
          </div>
        }
      />
    </PageContainer>
  );
};

export default ChallengeRunnerPage;
