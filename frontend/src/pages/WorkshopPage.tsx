import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import BackButton from '../components/atoms/BackButton';
import { CheckCircle2, XCircle, Play, Loader2, Lightbulb, RotateCcw, Check } from 'lucide-react';
import api from '../api';
import PageContainer from '../components/layout/PageContainer';
import WorkspaceLayout from '../components/layout/WorkspaceLayout';
import CodeEditor from '../components/molecules/CodeEditor';
import { useCodeDraft } from '../hooks/useCodeDraft';
import { draftKey } from '../lib/codeDraft';

interface WorkshopStepView {
  id: number;
  order: number;
  title: string;
  instructions: string;
  hint?: string | null;
  language: string;
  seedCode: string;
  completed: boolean;
}
interface Workshop {
  topicId: number;
  title: string;
  text: string;
  note: string;
  courseId: string;
  module: { week: number; title: string };
  steps: WorkshopStepView[];
  completedSteps: number;
  totalSteps: number;
  allCompleted: boolean;
}
interface Outcome {
  passed: boolean;
  passedCount: number;
  totalCount: number;
  tests: Array<{ name: string; pass: boolean; message?: string }>;
  stdout: string;
}

const WorkshopPage = () => {
  const { topicId } = useParams();
  const navigate = useNavigate();
  const [workshop, setWorkshop] = useState<Workshop | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [code, setCode] = useState('');
  const [hintShown, setHintShown] = useState(false);
  const [running, setRunning] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const hydratedRef = useRef(false);

  const activeStep = workshop?.steps[activeIdx];
  const storageKey = useMemo(
    () => (topicId && activeStep ? draftKey('workshop', `${topicId}_${activeStep.id}`) : null),
    [topicId, activeStep]
  );
  const { load: loadDraft, save: saveDraft, clear: clearDraft, savedAt: draftSavedAt } = useCodeDraft(storageKey);

  useEffect(() => {
    let cancelled = false;
    if (!topicId) return;
    setLoading(true);
    api
      .get(`/workshops/${topicId}`)
      .then((res) => {
        if (cancelled) return;
        setWorkshop(res.data);
        const firstIncomplete = res.data.steps.findIndex((s: WorkshopStepView) => !s.completed);
        setActiveIdx(firstIncomplete >= 0 ? firstIncomplete : 0);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.response?.data?.message || 'Workshop not found.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [topicId]);

  useEffect(() => {
    if (!activeStep) return;
    hydratedRef.current = false;
    const saved = loadDraft();
    setCode(saved !== null ? saved : activeStep.seedCode);
    setHintShown(false);
    setOutcome(null);
    setRunError(null);
    hydratedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  useEffect(() => {
    if (!hydratedRef.current || !storageKey) return;
    const timer = setTimeout(() => saveDraft(code), 400);
    return () => clearTimeout(timer);
  }, [code, saveDraft, storageKey]);

  const handleRun = useCallback(async () => {
    if (!topicId || !activeStep || running) return;
    setRunning(true);
    setRunError(null);
    setOutcome(null);
    try {
      const res = await api.post(`/workshops/${topicId}/steps/${activeStep.id}/run`, { code });
      setOutcome(res.data.outcome);
      if (res.data.stepCompleted) {
        setWorkshop((prev) => {
          if (!prev) return prev;
          const steps = prev.steps.map((s) => (s.id === activeStep.id ? { ...s, completed: true } : s));
          const completedSteps = steps.filter((s) => s.completed).length;
          return { ...prev, steps, completedSteps, allCompleted: res.data.allCompleted };
        });
      }
    } catch (err: any) {
      setRunError(err?.response?.data?.message || 'Failed to run step.');
    } finally {
      setRunning(false);
    }
  }, [topicId, activeStep, code, running]);

  if (loading) return <PageContainer className="py-16 text-center text-nx-text-muted">Loading workshop...</PageContainer>;
  if (error || !workshop) {
    return (
      <PageContainer className="py-16 text-center space-y-3">
        <p className="text-sm text-red-400 font-bold">{error || 'Workshop not found.'}</p>
        <button type="button" onClick={() => navigate('/dashboard')} className="text-xs font-bold text-cyan-400 underline">Back to dashboard</button>
      </PageContainer>
    );
  }
  if (!activeStep) return null;

  const allDone = workshop.allCompleted;

  return (
    <PageContainer maxWidth="max-w-7xl" className="py-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <BackButton />
        <span className="text-xs font-bold text-nx-text-muted">
          Workshop · {workshop.completedSteps}/{workshop.totalSteps} steps complete
        </span>
      </div>

      {allDone && (
        <div className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 size={18} /> Workshop complete! All steps passed.
        </div>
      )}

      <WorkspaceLayout
        instructions={
          <div className="space-y-4">
            <div>
              <span className="text-[12px] font-bold text-cyan-400">Guided Workshop</span>
              <h1 className="text-xl font-extrabold text-nx-text mt-1">{workshop.title}</h1>
              <p className="text-xs text-nx-text-muted mt-2 leading-relaxed">{workshop.text}</p>
            </div>
            <div className="space-y-2">
              <h2 className="text-[12px] font-extrabold tracking-tight text-nx-text0">Steps</h2>
              {workshop.steps.map((step, idx) => (
                <button type="button"
                  key={step.id}
                  onClick={() => setActiveIdx(idx)}
                  className={`w-full text-left p-3 rounded-xl border text-xs flex items-center gap-2.5 transition ${
                    idx === activeIdx
                      ? 'border-cyan-500/50 bg-cyan-500/10 text-white'
                      : 'border-nx-border bg-nx-surface text-nx-text hover:border-nx-border-strong'
                  }`}
                >
                  {step.completed ? <CheckCircle2 size={15} className="text-emerald-400 shrink-0" /> : <span className="w-4 h-4 rounded-full border border-nx-border-strong shrink-0" />}
                  <span className="font-bold">{step.order}. {step.title}</span>
                </button>
              ))}
            </div>
            <div className="pt-4 border-t border-nx-border space-y-2">
              <h2 className="text-[12px] font-extrabold tracking-tight text-emerald-400">
                Step {activeStep.order} · {activeStep.title}
              </h2>
              <p className="text-sm text-nx-text leading-relaxed">{activeStep.instructions}</p>
              {activeStep.hint && (
                hintShown ? (
                  <p className="text-xs text-amber-200 bg-amber-500/5 border border-amber-500/20 rounded-lg p-3">
                    <span className="font-black text-amber-400">Hint:</span> {activeStep.hint}
                  </p>
                ) : (
                  <button type="button" onClick={() => setHintShown(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/30 text-amber-300 text-[12px] font-bold hover:bg-amber-500/10">
                    <Lightbulb size={13} /> Show Hint
                  </button>
                )
              )}
            </div>
          </div>
        }
        editor={
          <div>
            <div className="bg-nx-surface px-4 py-2 border-b border-nx-border flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[12px] font-black text-nx-text-muted uppercase tracking-widest">{activeStep.language}</span>
                {draftSavedAt && <span className="text-[12px] font-semibold text-emerald-500">Draft saved</span>}
              </div>
              <div className="flex gap-2">
                <button type="button"
                  onClick={() => { setCode(activeStep.seedCode); clearDraft(); setOutcome(null); setRunError(null); }}
                  className="p-1.5 hover:bg-nx-raised rounded-lg text-nx-text-muted"
                  aria-label="Reset step code"
                ><RotateCcw size={14} /></button>
                <button type="button"
                  onClick={handleRun}
                  disabled={running}
                  className="flex items-center gap-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 disabled:bg-nx-raised text-white rounded-lg text-[12px] font-bold"
                >
                  {running ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />} Run Step
                </button>
              </div>
            </div>
            <div className="p-3 bg-nx-bg">
              <CodeEditor value={code} onChange={setCode} language={activeStep.language} onRun={handleRun} height={340} ariaLabel={`Step ${activeStep.order} code editor`} />
            </div>
          </div>
        }
        output={
          <div className="p-4 space-y-3">
            {runError && (
              <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-red-300 text-sm">{runError}</div>
            )}
            {!runError && !outcome && (
              <p className="text-xs text-nx-text0">Run your code to check this step. A step passes when all its checks pass.</p>
            )}
            {outcome && (
              <div className="space-y-2">
                <div className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 ${outcome.passed ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : 'border-amber-500/30 bg-amber-500/10 text-amber-300'}`}>
                  {outcome.passed ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                  {outcome.passed ? 'Step passed' : 'Some checks failed'} · {outcome.passedCount}/{outcome.totalCount}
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
                {outcome.passed && activeIdx < workshop.steps.length - 1 && (
                  <button type="button"
                    onClick={() => setActiveIdx(activeIdx + 1)}
                    className="mt-1 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-600 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    Next Step <Check size={13} />
                  </button>
                )}
              </div>
            )}
          </div>
        }
        footer={
          <div className="px-4 py-2 text-[12px] text-nx-text0 flex flex-wrap justify-between gap-2">
            <span>{workshop.note}</span>
            <span>Step checks run in the sandbox · Ctrl/Cmd+Enter to run</span>
          </div>
        }
      />
    </PageContainer>
  );
};

export default WorkshopPage;
