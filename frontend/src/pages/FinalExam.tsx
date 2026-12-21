import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import BackButton from '../components/atoms/BackButton';
import { Clock, CheckCircle2, XCircle, Loader2, AlertCircle, Award, RotateCcw, FileQuestion } from 'lucide-react';
import api from '../api';
import PageContainer from '../components/layout/PageContainer';

interface ExamMeta {
  courseId: string;
  courseTitle: string;
  requireFinalExam: boolean;
  passPercent: number;
  timeLimitSec: number;
  questionCount: number;
  eligible: boolean;
  reason: string | null;
  totalModules: number;
  passedModules: number;
  attempts: Array<{ id: number; score: number; passed: boolean; createdAt: string }>;
  bestPassed: boolean;
  activeAttempt: { id: number; startedAt: string; expiresAt: string; timedOut: boolean } | null;
}
interface ExamQuestion { id: number; text: string; options: string[]; }
interface ExamSession {
  attemptId: number;
  resumed: boolean;
  startedAt: string;
  expiresAt: string;
  passPercent: number;
  timeLimitSec: number;
  questions: ExamQuestion[];
}
interface ExamResult {
  attemptId: number;
  score: number;
  correctCount: number;
  totalQuestions: number;
  passed: boolean;
  grade: string;
  timedOut: boolean;
  passPercent: number;
  breakdown: Array<{ questionId: number; text: string; userAnswer: string | null; correctAnswer: string; isCorrect: boolean; explanation: string | null }>;
}

const formatTime = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
};

const FinalExam = () => {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const [meta, setMeta] = useState<ExamMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<ExamSession | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<ExamResult | null>(null);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const autoSubmittedRef = useRef(false);

  const loadMeta = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/final-exam/${encodeURIComponent(courseId)}/meta`);
      setMeta(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load final exam.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  const submitExam = useCallback(async () => {
    if (!courseId || submitting) return;
    setSubmitting(true);
    try {
      const res = await api.post(`/final-exam/${encodeURIComponent(courseId)}/submit`, { answers });
      setResult(res.data);
      setSession(null);
      setAnswers({});
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to submit final exam.');
    } finally {
      setSubmitting(false);
    }
  }, [courseId, answers, submitting]);

  // Countdown + auto-submit at 0:00
  useEffect(() => {
    if (!session) return;
    const tick = () => {
      const remaining = Math.floor((new Date(session.expiresAt).getTime() - Date.now()) / 1000);
      setTimeLeft(remaining);
      if (remaining <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        submitExam();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [session, submitExam]);

  const handleStart = async () => {
    if (!courseId) return;
    setStarting(true);
    setError(null);
    try {
      const res = await api.post(`/final-exam/${encodeURIComponent(courseId)}/start`);
      setResult(null);
      setAnswers({});
      autoSubmittedRef.current = false;
      setSession(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not start the final exam.');
    } finally {
      setStarting(false);
    }
  };

  if (loading) {
    return (
      <PageContainer className="py-16 flex items-center justify-center text-nx-text-muted gap-2">
        <Loader2 className="animate-spin" size={18} /> Loading final exam...
      </PageContainer>
    );
  }

  if (!courseId) return null;

  return (
    <PageContainer className="py-8 space-y-6 max-w-4xl">
      <BackButton />

      {error && (
        <div className="p-4 rounded-2xl border border-red-500/30 bg-red-500/5 text-red-300 text-sm flex items-center gap-2">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {/* Result view */}
      {result && (
        <div className="space-y-5">
          <div className="p-6 rounded-2xl border border-nx-border bg-nx-raised text-center space-y-3">
            <div className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-xs font-bold ${result.passed ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-red-500/10 border-red-500/30 text-red-300'}`}>
              {result.passed ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
              {result.passed ? 'Passed' : result.timedOut ? 'Time Expired' : 'Not Passed'}
            </div>
            <h1 className="text-4xl font-extrabold text-nx-text">{result.score}%</h1>
            <p className="text-sm text-nx-text-muted">
              Grade {result.grade} · {result.correctCount}/{result.totalQuestions} correct · Pass mark {result.passPercent}%
            </p>
            {result.timedOut && <p className="text-xs text-amber-400">Time ran out — this attempt was auto-submitted and marked not passed.</p>}
            <div className="flex flex-wrap gap-3 justify-center pt-2">
              {result.passed && (
                <button type="button" onClick={() => navigate(`/course/${encodeURIComponent(courseId)}`)} className="px-5 py-2.5 rounded-xl bg-nx-accent hover:bg-nx-accent-strong text-nx-on-accent text-sm font-bold inline-flex items-center gap-2">
                  <Award size={14} /> Back to Course
                </button>
              )}
              <button type="button" onClick={handleStart} disabled={starting || !meta?.eligible} className="px-5 py-2.5 rounded-xl border border-nx-border hover:border-cyan-500 text-nx-text text-xs font-bold inline-flex items-center gap-2 disabled:opacity-40">
                {starting ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />} Retake Exam
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xs font-extrabold tracking-tight text-nx-text0">Answer review</h2>
            {result.breakdown.map((item, idx) => (
              <div key={item.questionId} className="p-4 rounded-xl border border-nx-border bg-nx-surface">
                <div className="flex items-start gap-2">
                  {item.isCorrect ? <CheckCircle2 size={15} className="text-emerald-400 shrink-0 mt-0.5" /> : <XCircle size={15} className="text-red-400 shrink-0 mt-0.5" />}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-nx-text">{idx + 1}. {item.text}</p>
                    {!item.isCorrect && (
                      <p className="text-xs text-nx-text-muted mt-1">
                        Your answer: <span className="text-red-400 font-bold">{item.userAnswer || '—'}</span> · Correct: <span className="text-emerald-400 font-bold">{item.correctAnswer}</span>
                      </p>
                    )}
                    {item.explanation && (
                      <p className="text-xs text-nx-signal/80 mt-1"><span className="font-semibold text-nx-signal">Explanation:</span> {item.explanation}</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active exam view */}
      {!result && session && (
        <div className="space-y-5">
          <div className="sticky top-20 z-10 p-4 rounded-2xl border border-nx-border bg-nx-bg/95 backdrop-blur flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-extrabold text-nx-text">Final Exam · {meta?.courseTitle || courseId}</h1>
              <p className="text-xs text-nx-text-muted">{Object.keys(answers).length}/{session.questions.length} answered · Pass mark {session.passPercent}%</p>
            </div>
            <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border font-mono text-sm font-black ${timeLeft <= 60 ? 'border-red-500/40 bg-red-500/10 text-red-300' : 'border-cyan-500/30 bg-cyan-500/10 text-nx-signal'}`} role="timer" aria-live="off">
              <Clock size={15} /> {formatTime(timeLeft)}
            </div>
          </div>

          <div className="space-y-4">
            {session.questions.map((q, idx) => (
              <fieldset key={q.id} className="p-5 rounded-2xl border border-nx-border bg-nx-surface space-y-3">
                <legend className="text-sm font-bold text-nx-text">{idx + 1}. {q.text}</legend>
                <div className="space-y-2">
                  {q.options.map((opt) => {
                    const checked = answers[String(q.id)] === opt;
                    return (
                      <label key={opt} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition ${checked ? 'border-nx-accent bg-nx-accent/10 text-nx-text' : 'border-nx-border hover:border-nx-border-strong text-nx-text-muted'}`}>
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          value={opt}
                          checked={checked}
                          onChange={() => setAnswers((prev) => ({ ...prev, [String(q.id)]: opt }))}
                          className="accent-amber-500"
                        />
                        <span className="text-sm">{opt}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 justify-end">
            <button type="button" onClick={() => { setSession(null); setAnswers({}); }} disabled={submitting} className="px-5 py-3 rounded-xl border border-nx-border-strong text-nx-text-muted hover:bg-nx-raised text-xs font-bold">
              Cancel
            </button>
            <button type="button" onClick={submitExam} disabled={submitting} className="px-6 py-3 rounded-xl bg-nx-accent hover:bg-nx-accent-strong text-nx-on-accent text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50">
              {submitting ? <Loader2 size={14} className="animate-spin" /> : null} Submit Final Exam
            </button>
          </div>
        </div>
      )}

      {/* Intro view */}
      {!result && !session && meta && (
        <div className="space-y-5">
          <header className="space-y-2">
            <span className="inline-flex items-center gap-2 text-[12px] font-bold text-nx-signal">
              <FileQuestion size={14} /> Final assessment
            </span>
            <h1 className="text-3xl font-extrabold text-nx-text">Final Exam · {meta.courseTitle}</h1>
            <p className="text-sm text-nx-text-muted max-w-2xl">
              Pass the final exam to complete your learning track. The exam is free; certificate issuance requires a separate paid certificate flow after eligibility.
            </p>
          </header>

          <div className="grid sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl border border-nx-border bg-nx-surface">
              <p className="text-[12px] font-semibold text-nx-text0">Questions</p>
              <p className="text-xl font-black text-nx-text mt-1">{meta.questionCount}</p>
            </div>
            <div className="p-4 rounded-2xl border border-nx-border bg-nx-surface">
              <p className="text-[12px] font-semibold text-nx-text0">Pass mark</p>
              <p className="text-xl font-black text-nx-text mt-1">{meta.passPercent}%</p>
            </div>
            <div className="p-4 rounded-2xl border border-nx-border bg-nx-surface">
              <p className="text-[12px] font-semibold text-nx-text0">Time limit</p>
              <p className="text-xl font-black text-nx-text mt-1">{Math.round(meta.timeLimitSec / 60)} min</p>
            </div>
          </div>

          {meta.questionCount === 0 && (
            <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/5 text-amber-300 text-sm">
              Final exam questions for this course are not configured yet.
            </div>
          )}
          {!meta.eligible && (
            <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/5 text-amber-300 text-sm">
              {meta.reason || 'Complete all module quizzes before taking the final exam.'}
            </div>
          )}
          {meta.bestPassed && (
            <div className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 text-emerald-300 text-sm flex items-center gap-2">
              <CheckCircle2 size={16} /> You have already passed this final exam. You can retake it anytime.
            </div>
          )}
          {meta.activeAttempt && !meta.activeAttempt.timedOut && (
            <div className="p-4 rounded-2xl border border-cyan-500/30 bg-cyan-500/5 text-nx-signal text-sm">
              You have an exam attempt in progress. Starting will resume it and keep the original timer.
            </div>
          )}

          <button type="button"
            onClick={handleStart}
            disabled={starting || meta.questionCount === 0 || !meta.eligible}
            className="px-6 py-3 rounded-xl bg-nx-accent hover:bg-nx-accent-strong text-nx-on-accent text-sm font-bold inline-flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {starting ? <Loader2 size={14} className="animate-spin" /> : null}
            {meta.activeAttempt && !meta.activeAttempt.timedOut ? 'Resume Final Exam' : 'Start Final Exam'}
          </button>

          {meta.attempts.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-xs font-extrabold tracking-tight text-nx-text0">Previous attempts</h2>
              <div className="space-y-2">
                {meta.attempts.map((a) => (
                  <div key={a.id} className="flex items-center justify-between p-3 rounded-xl border border-nx-border bg-nx-surface text-xs">
                    <span className="text-nx-text-muted">{new Date(a.createdAt).toLocaleString()}</span>
                    <span className={`font-black ${a.passed ? 'text-emerald-400' : 'text-red-400'}`}>{a.score}% · {a.passed ? 'Passed' : 'Failed'}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </PageContainer>
  );
};

export default FinalExam;
