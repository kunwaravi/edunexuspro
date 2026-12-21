import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import BackButton from '../components/atoms/BackButton';
import { CheckCircle2, XCircle, Play, Loader2, RotateCcw, Trophy } from 'lucide-react';
import api from '../api';
import PageContainer from '../components/layout/PageContainer';
import WorkspaceLayout from '../components/layout/WorkspaceLayout';
import CodeEditor from '../components/molecules/CodeEditor';
import { useCodeDraft } from '../hooks/useCodeDraft';
import { draftKey } from '../lib/codeDraft';

interface Lab {
  topicId: number;
  title: string;
  objective: string;
  userStories: string[];
  language: string;
  seedCode: string;
  courseId: string;
  module: { week: number; title: string };
  testCount: number;
  completed: boolean;
}
interface Outcome {
  passed: boolean;
  passedCount: number;
  totalCount: number;
  tests: Array<{ name: string; pass: boolean; message?: string }>;
  stdout: string;
}

const LabPage = () => {
  const { topicId } = useParams();
  const navigate = useNavigate();
  const [lab, setLab] = useState<Lab | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [running, setRunning] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const hydratedRef = useRef(false);

  const draftKeyValue = topicId ? draftKey('lab', topicId) : null;
  const { load: loadDraft, save: saveDraft, clear: clearDraft, savedAt: draftSavedAt } = useCodeDraft(draftKeyValue);

  useEffect(() => {
    let cancelled = false;
    if (!topicId) return;
    setLoading(true);
    api
      .get(`/labs/${topicId}`)
      .then((res) => {
        if (cancelled) return;
        setLab(res.data);
        hydratedRef.current = false;
        const saved = loadDraft();
        setCode(saved !== null ? saved : res.data.seedCode);
        hydratedRef.current = true;
      })
      .catch((err) => {
        if (!cancelled) setError(err?.response?.data?.message || 'Lab not found.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicId]);

  useEffect(() => {
    if (!hydratedRef.current || !draftKeyValue) return;
    const timer = setTimeout(() => saveDraft(code), 400);
    return () => clearTimeout(timer);
  }, [code, saveDraft, draftKeyValue]);

  const handleRun = useCallback(async () => {
    if (!topicId || !lab || running) return;
    setRunning(true);
    setRunError(null);
    setOutcome(null);
    try {
      const res = await api.post(`/labs/${topicId}/run`, { code });
      setOutcome(res.data.outcome);
      if (res.data.passed) {
        setLab((prev) => (prev ? { ...prev, completed: true } : prev));
      }
    } catch (err: any) {
      setRunError(err?.response?.data?.message || 'Failed to run lab tests.');
    } finally {
      setRunning(false);
    }
  }, [topicId, lab, code, running]);

  if (loading) return <PageContainer className="py-16 text-center text-nx-text-muted">Loading lab...</PageContainer>;
  if (error || !lab) {
    return (
      <PageContainer className="py-16 text-center space-y-3">
        <p className="text-sm text-red-400 font-bold">{error || 'Lab not found.'}</p>
        <button type="button" onClick={() => navigate('/dashboard')} className="text-xs font-bold text-cyan-400 underline">Back to dashboard</button>
      </PageContainer>
    );
  }

  return (
    <PageContainer maxWidth="max-w-7xl" className="py-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <BackButton />
        <span className={`text-xs font-bold ${lab.completed ? 'text-emerald-400' : 'text-nx-text-muted'}`}>
          {lab.completed ? 'Lab completed' : `${lab.testCount} automated tests`}
        </span>
      </div>

      {lab.completed && !outcome && (
        <div className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-sm font-bold flex items-center gap-2">
          <Trophy size={18} /> You already completed this lab. Improve your solution or re-run tests anytime.
        </div>
      )}

      <WorkspaceLayout
        instructions={
          <div className="space-y-4">
            <div>
              <span className="text-[12px] font-bold text-purple-400">Hands-on Lab</span>
              <h1 className="text-xl font-extrabold text-nx-text mt-1">{lab.title}</h1>
              <p className="text-sm text-nx-text mt-2 leading-relaxed">{lab.objective}</p>
            </div>
            <div className="pt-4 border-t border-nx-border space-y-2">
              <h2 className="text-[12px] font-extrabold tracking-tight text-emerald-400">User Stories</h2>
              <ul className="space-y-2">
                {lab.userStories.map((story, i) => (
                  <li key={i} className="text-xs text-nx-text flex items-start gap-2">
                    <CheckCircle2 size={13} className="text-emerald-500 mt-0.5 shrink-0" />
                    <span>{story}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-[12px] text-nx-text0 pt-2 border-t border-nx-border">
              Week {lab.module.week} · {lab.module.title}
            </p>
          </div>
        }
        editor={
          <div>
            <div className="bg-nx-surface px-4 py-2 border-b border-nx-border flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[12px] font-black text-nx-text-muted uppercase tracking-widest">{lab.language}</span>
                {draftSavedAt && <span className="text-[12px] font-semibold text-emerald-500">Draft saved</span>}
              </div>
              <div className="flex gap-2">
                <button type="button"
                  onClick={() => { setCode(lab.seedCode); clearDraft(); setOutcome(null); setRunError(null); }}
                  className="p-1.5 hover:bg-nx-raised rounded-lg text-nx-text-muted"
                  aria-label="Reset lab code"
                ><RotateCcw size={14} /></button>
                <button type="button"
                  onClick={handleRun}
                  disabled={running}
                  className="flex items-center gap-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 disabled:bg-nx-raised text-white rounded-lg text-[12px] font-bold"
                >
                  {running ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />} Run Tests
                </button>
              </div>
            </div>
            <div className="p-3 bg-nx-bg">
              <CodeEditor value={code} onChange={setCode} language={lab.language} onRun={handleRun} height={380} ariaLabel={`${lab.title} code editor`} />
            </div>
          </div>
        }
        output={
          <div className="p-4 space-y-3">
            {runError && <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-red-300 text-sm">{runError}</div>}
            {!runError && !outcome && (
              <p className="text-xs text-nx-text0">Read the user stories, write your solution, then run the automated tests.</p>
            )}
            {outcome && (
              <div className="space-y-2">
                <div className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 ${outcome.passed ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : 'border-amber-500/30 bg-amber-500/10 text-amber-300'}`}>
                  {outcome.passed ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                  {outcome.passed ? 'All lab tests passed' : 'Some tests failed'} · {outcome.passedCount}/{outcome.totalCount}
                </div>
                {outcome.tests.map((t, i) => (
                  <div key={i} className={`p-2.5 rounded-lg border text-xs ${t.pass ? 'border-emerald-500/15 bg-emerald-500/[0.04] text-nx-text-muted' : 'border-red-500/15 bg-red-500/[0.04] text-red-300'}`}>
                    <p className="font-mono break-words">{t.name}</p>
                    {!t.pass && t.message && <p className="text-[12px] text-red-400/80 mt-0.5">{t.message}</p>}
                  </div>
                ))}
                {outcome.stdout && (
                  <pre className="mt-2 bg-nx-surface border border-nx-border rounded-lg p-3 text-cyan-300/90 font-mono text-[12px] whitespace-pre-wrap break-words overflow-x-auto max-h-40">
                    {outcome.stdout}
                  </pre>
                )}
              </div>
            )}
          </div>
        }
        footer={
          <div className="px-4 py-2 text-[12px] text-nx-text0 flex flex-wrap justify-between gap-2">
            <span>Lab tests run in the sandbox · Ctrl/Cmd+Enter to run</span>
            <span>Pass all tests to complete the lab</span>
          </div>
        }
      />
    </PageContainer>
  );
};

export default LabPage;
