import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import BackButton from '../components/atoms/BackButton';
import api from '../api';
import { useUI } from '../context/UIContext';
import { Trophy, Timer, ChevronLeft, ChevronRight, CheckCircle2, XCircle, RefreshCw, Award, FileQuestion } from 'lucide-react';
import Skeleton from '../components/atoms/Skeleton';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { prefersReducedMotion } from '../lib/motion';
import CodePlayground from '../components/molecules/CodePlayground';
import PageContainer from '../components/layout/PageContainer';

interface Question {
  id: number;
  category: string;
  topic: string;
  difficulty: string;
  text: string;
  options: string[];
}

interface FeedbackItem {
  questionId: number;
  text: string;
  topic: string;
  difficulty: string;
  userAnswer: string;
  correctAnswer: string;
  explanation: string;
  isCorrect: boolean;
}

const codingTemplates = {
  C: {
    language: 'C',
    initialCode: `#include <stdio.h>\n// System register masking exercise\n// Task: Set bit 3 and bit 0 of the Control Register (SYS_CTRL_REG)\n\nunsigned int mock_register = 0x00;\n#define SYS_CTRL_REG mock_register\n\nint main() {\n    // TODO: Write your register bitmasking solution here\n    SYS_CTRL_REG |= (1 << 3) | (1 << 0);\n    \n    printf("Registers configured. Value: 0x%X\\n", SYS_CTRL_REG);\n    return 0;\n}`,
    expectedOutput: 'Registers configured. Value: 0x9'
  },
  'C++': {
    language: 'C++',
    initialCode: `#include <iostream>\n// OOP Embedded optimization exercise\n// Task: Instantiate TempSensor with a value of 24.5 and output it.\n\nclass TempSensor {\nprivate:\n    float temp;\npublic:\n    TempSensor(float t) : temp(t) {}\n    float getCelsius() const { return temp; }\n};\n\nint main() {\n    // TODO: Complete class instantiation\n    TempSensor sensor(24.5);\n    \n    std::cout << "Sensor temperature: " << sensor.getCelsius() << " C" << std::endl;\n    return 0;\n}`,
    expectedOutput: 'Sensor temperature: 24.5 C'
  },
  IoT: {
    language: 'C++ (IoT)',
    initialCode: `#include <stdio.h>\n// ESP32 WiFi and MQTT publish simulation\n// Task: Initialize setup and print MQTT published event.\n\nvoid setup() {\n    printf("ESP32 setup: Initializing WiFi connection...\\n");\n    printf("ESP32 setup: Connecting to MQTT Broker...\\n");\n}\n\nint main() {\n    setup();\n    // TODO: Publish sensor payload\n    printf("MQTT Published: topic=sensors/temp payload=24.5\\n");\n    return 0;\n}`,
    expectedOutput: 'MQTT Published: topic=sensors/temp payload=24.5'
  }
};

const PracticeArena = () => {
  const [mode, setMode] = useState<'mcq' | 'coding'>('mcq');
  const [selectedLang, setSelectedLang] = useState<'C' | 'C++' | 'IoT'>('C');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { confirmDialog, addToast } = useUI();
  const category = searchParams.get('category') || 'Programming';

  // D1e: the coding playground ships C/C++/IoT templates for the programming
  // categories only. New non-coding categories (e.g. Design) get the MCQ arena
  // alone — coding mode would otherwise show an irrelevant template.
  const isCodingCategory = category === 'Programming' || category === 'Electronics';
  useEffect(() => {
    if (!isCodingCategory && mode === 'coding') setMode('mcq');
  }, [isCodingCategory, mode]);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [timeLeft, setTimeLeft] = useState(900); // 15 minutes in seconds
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState<{
    score: number;
    totalQuestions: number;
    accuracy: number;
    pointsEarned: number;
    breakdown: FeedbackItem[];
  } | null>(null);

  // P3-005: server-driven filters, history and coding challenge list
  const [meta, setMeta] = useState<{ categories: { name: string; count: number }[]; topics: string[]; difficulties: string[] }>({
    categories: [], topics: [], difficulties: [],
  });
  const [topicFilter, setTopicFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [history, setHistory] = useState<Array<{ id: number; category: string; topic?: string | null; difficulty?: string | null; score: number; totalQuestions: number; accuracy: number; createdAt: string }>>([]);
  const [codingChallenges, setCodingChallenges] = useState<Array<{ id: number; title: string; challengeType: string; courseTitle?: string; week?: number | null; completed: boolean }>>([]);

  // Callbacks defined first
  const fetchHistory = useCallback(async () => {
    try {
      const res = await api.get('/practice/history', { params: { category, limit: 5 } });
      setHistory(Array.isArray(res.data) ? res.data : []);
    } catch {
      /* history is non-critical */
    }
  }, [category]);

  const handleOptionSelect = useCallback((questionId: number, option: string) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: option,
    }));
  }, []);

  const submitTest = useCallback(async (force = false) => {
    if (!force) {
      const answeredCount = Object.keys(answers).length;
      if (answeredCount < questions.length) {
        const ok = await confirmDialog({
          title: 'Submit partial set?',
          message: `You have only answered ${answeredCount} of ${questions.length} questions. Unanswered questions will be marked incorrect.`,
          confirmLabel: 'Submit Anyway',
          danger: true,
        });
        if (!ok) return;
      } else {
        const ok = await confirmDialog({
          title: 'Submit practice set?',
          message: 'Are you ready to submit your practice test?',
          confirmLabel: 'Submit',
        });
        if (!ok) return;
      }
    }

    setSubmitting(true);
    try {
      const res = await api.post('/practice/submit', {
        category,
        answers,
        questionIds: questions.map((q) => q.id),
        ...(topicFilter !== 'all' ? { topic: topicFilter } : {}),
        ...(difficultyFilter !== 'all' ? { difficulty: difficultyFilter } : {}),
      });

      setResults(res.data);
      fetchHistory();

      // Decoration only — skipped under prefers-reduced-motion. The accuracy
      // figure itself is rendered in the results panel either way.
      if (res.data.accuracy >= 65 && !prefersReducedMotion()) {
        confetti({
          particleCount: 120,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#10b981', '#34d399', '#60a5fa', '#f59e0b'],
        });
      }
    } catch (err) {
      console.error('Failed to submit practice test:', err);
      addToast('An error occurred during submission. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  }, [answers, questions, category, topicFilter, difficultyFilter, confirmDialog, addToast, fetchHistory]);

  const handleAutoSubmit = useCallback(() => {
    addToast('Time is up! Your practice test is being submitted automatically.', 'warning');
    submitTest(true);
  }, [submitTest]);

  // Fetch Questions with topic/difficulty filters (P3-005)
  const fetchQuestions = useCallback(async () => {
    setLoading(true);
    setFetchError(false);
    try {
      const params: Record<string, string> = { category };
      if (topicFilter !== 'all') params.topic = topicFilter;
      if (difficultyFilter !== 'all') params.difficulty = difficultyFilter;
      const res = await api.get('/practice/questions', { params });
      setQuestions(res.data.questions || []);
    } catch (err) {
      console.error('Failed to fetch practice questions:', err);
      setFetchError(true);
    } finally {
      setLoading(false);
    }
  }, [category, topicFilter, difficultyFilter]);

  useEffect(() => {
    let cancelled = false;
    api.get('/practice/meta', { params: { category } }).then((res) => {
      if (!cancelled) setMeta(res.data);
    }).catch(() => { /* non-critical */ });
    return () => { cancelled = true; };
  }, [category]);

  useEffect(() => {
    api.get('/practice/challenges', { params: { limit: 50 } }).then((res) => {
      setCodingChallenges(Array.isArray(res.data) ? res.data : []);
    }).catch(() => { /* non-critical */ });
  }, []);

  useEffect(() => {
    setAnswers({});
    setCurrentIdx(0);
    fetchQuestions();
    fetchHistory();
  }, [fetchQuestions, fetchHistory]);

  // M-046 — single-shot guard so a failed timeout auto-submit can never
  // re-fire. Previously, `submitting=false` after an error re-ran the timer
  // effect with `timeLeft` still 0, so handleAutoSubmit fired again → toast
  // storm + an unbounded re-submit loop. Reset per session in handleRetry.
  const didAutoSubmit = useRef(false);

  // Countdown Timer — M-046 state machine:
  //  - Paused in coding mode (the sandbox owns its own 3s execution limit; an
  //    MCQ auto-submit must never fire while the user is in a coding exercise).
  //  - Timeout auto-submit fires exactly once (guarded by didAutoSubmit); a
  //    failed submit surfaces one error toast and waits for a manual retry.
  useEffect(() => {
    if (loading || results || submitting || mode !== 'mcq') return;

    if (timeLeft <= 0) {
      if (!didAutoSubmit.current) {
        didAutoSubmit.current = true;
        handleAutoSubmit();
      }
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [loading, results, submitting, mode, timeLeft, handleAutoSubmit]);

  const handleRetry = () => {
    didAutoSubmit.current = false;
    setAnswers({});
    setResults(null);
    setCurrentIdx(0);
    setTimeLeft(900);
    window.scrollTo(0, 0);
  };

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainingSecs = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${remainingSecs.toString().padStart(2, '0')}`;
  };

  // #46 — 3-tier timer cue: ok (emerald) → warn (amber, last 2 min) → critical (red, last 60s).
  const timerTier = timeLeft <= 60 ? 'critical' : timeLeft <= 120 ? 'warn' : 'ok';
  const timerColors: { icon: string; text: string; bar: string; ring: string } = {
    ok: {
      icon: 'text-nx-success',
      text: 'text-nx-success',
      bar: 'bg-emerald-500 dark:bg-emerald-400',
      ring: 'border-slate-200 dark:border-nx-border',
    },
    warn: {
      icon: 'text-amber-500 animate-pulse',
      text: 'text-nx-primary',
      bar: 'bg-amber-500',
      ring: 'border-amber-300 dark:border-amber-500/40',
    },
    critical: {
      icon: 'text-rose-500 animate-pulse',
      text: 'text-nx-danger',
      bar: 'bg-rose-500',
      ring: 'border-rose-400 dark:border-rose-500/50 shadow-lg shadow-rose-500/10',
    },
  }[timerTier];
  const timeFrac = Math.max(timeLeft / 900, 0);

  if (loading) {
    return (
      <PageContainer maxWidth="max-w-5xl" className="py-6 space-y-6" role="status" aria-label="Loading practice arena">
        <h1 className="sr-only">Practice Arena</h1>
        <span className="sr-only">Loading questions…</span>
        {/* breadcrumb + timer pill */}
        <div className="flex items-center justify-between border-b border-nx-border pb-4">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-9 w-28 rounded-2xl" />
        </div>
        {/* header */}
        <div className="text-center space-y-3">
          <Skeleton className="h-5 w-44 mx-auto rounded-full" />
          <Skeleton className="h-8 w-72 max-w-full mx-auto" />
          <Skeleton className="h-4 w-96 max-w-full mx-auto" />
        </div>
        {/* mode switcher */}
        <Skeleton className="h-14 w-72 max-w-full mx-auto rounded-2xl" />
        {/* navigator + question card */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          <div className="lg:col-span-1 space-y-4">
            <Skeleton className="h-4 w-32" />
            <div className="grid grid-cols-5 gap-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-10 w-10 rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-24 rounded-2xl" />
          </div>
          <div className="lg:col-span-3">
            <Skeleton className="h-72 rounded-3xl" />
          </div>
        </div>
      </PageContainer>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="py-24 text-center max-w-lg mx-auto space-y-6">
        <h1 className="sr-only">Practice Arena</h1>
        <span className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-nx-accent/10 text-amber-500 dark:text-amber-400">
          <FileQuestion size={24} />
        </span>
        <div className="space-y-1">
          <h2 className="text-2xl font-extrabold text-nx-text">
            {fetchError ? 'Failed to Load Questions' : 'No Questions Available'}
          </h2>
          <p className="text-nx-text-muted text-sm">
            {fetchError
              ? 'Could not reach the server. Check your connection and try again.'
              : `Practice questions for the ${category} category are not currently seeded.`}
          </p>
        </div>
        <div className="flex items-center justify-center gap-3">
          {/* M-046 — retry-on-empty: offer a re-fetch even when the load
              succeeded but returned no questions (they may have been seeded
              since), not just when the fetch errored. */}
          <button type="button"
            onClick={() => fetchQuestions()}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2.5 px-6 rounded-xl transition"
          >
            Retry
          </button>
          <button type="button"
            onClick={() => navigate('/dashboard')}
            className="bg-nx-raised hover:bg-slate-200 dark:hover:bg-nx-raised text-slate-700 dark:text-nx-text font-bold py-2.5 px-6 rounded-xl transition"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIdx];

  return (
    <PageContainer maxWidth="max-w-5xl">
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="py-6 space-y-6"
    >
      {/* Top Breadcrumb Header */}
      <div className="flex items-center justify-between border-b border-nx-border pb-4">
        <BackButton />

        {!results && (
          <div
            className={`flex items-center gap-2 bg-nx-surface border px-4 py-2 rounded-2xl shadow-inner transition-colors ${timerColors.ring}`}
            title={timerTier === 'critical' ? 'Time is almost up — submit now!' : timerTier === 'warn' ? 'Under 2 minutes remaining' : undefined}
          >
            <Timer className={`w-4 h-4 ${timerColors.icon}`} />
            <span className={`font-mono text-sm font-black tracking-widest ${timerColors.text}`}>
              {formatTime(timeLeft)}
            </span>
            <span className="w-16 h-1 rounded-full bg-nx-raised overflow-hidden ml-1 hidden sm:block">
              <span
                className={`block h-full rounded-full transition-all duration-1000 ${timerColors.bar}`}
                style={{ width: `${timeFrac * 100}%` }}
              />
            </span>
          </div>
        )}
      </div>

      <div className="text-center space-y-2">
        <div className="inline-block bg-nx-success/10 border border-emerald-200 dark:border-emerald-500/20 px-4 py-1 rounded-full text-nx-success text-[12px] font-bold mb-1">
          {category} Practice Arena
        </div>
        <h1 className="text-2xl md:text-3xl font-extrabold text-nx-text tracking-tight">
          Edunexus Adaptive Learning Workbench
        </h1>
        <p className="text-nx-text-muted text-xs max-w-xl mx-auto">
          Reinforce conceptual skills. 10 XP points awarded for every correct solution. Re-attempt to beat your personal best.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="flex justify-center gap-4 bg-nx-raised/30 border border-slate-200 dark:border-nx-border p-2.5 rounded-2xl max-w-sm mx-auto">
        <button type="button"
          onClick={() => setMode('mcq')}
          className={`flex-1 py-2 rounded-xl text-[12px] font-bold transition-all ${
            mode === 'mcq'
              ? 'bg-emerald-600 text-slate-950 shadow-md'
              : 'text-nx-text-muted hover:text-slate-900 dark:hover:text-nx-text'
          }`}
        >
          Adaptive Quiz Mode
        </button>
        {isCodingCategory && (
          <button type="button"
            onClick={() => setMode('coding')}
            className={`flex-1 py-2 rounded-xl text-[12px] font-bold transition-all ${
              mode === 'coding'
                ? 'bg-emerald-600 text-slate-950 shadow-md'
                : 'text-nx-text-muted hover:text-slate-900 dark:hover:text-nx-text'
            }`}
          >
            Interactive Coding Mode
          </button>
        )}
      </div>

      {mode === 'mcq' && !results && (
        <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-center gap-2 text-xs">
          <label className="flex items-center gap-1.5 text-nx-text-muted font-semibold">
            Category
            <select
              value={category}
              onChange={(e) => navigate(`/practice/arena?category=${encodeURIComponent(e.target.value)}`)}
              className="px-2 py-1.5 rounded-lg border border-nx-border bg-nx-surface text-nx-text"
              aria-label="Practice category"
            >
              {(meta.categories.length > 0 ? meta.categories.map((c) => c.name) : [category]).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          {meta.topics.length > 0 && (
            <label className="flex items-center gap-1.5 text-nx-text-muted font-semibold">
              Topic
              <select
                value={topicFilter}
                onChange={(e) => setTopicFilter(e.target.value)}
                className="px-2 py-1.5 rounded-lg border border-nx-border bg-nx-surface text-nx-text"
                aria-label="Practice topic"
              >
                <option value="all">All topics</option>
                {meta.topics.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
          )}
          {meta.difficulties.length > 0 && (
            <label className="flex items-center gap-1.5 text-nx-text-muted font-semibold">
              Difficulty
              <select
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value)}
                className="px-2 py-1.5 rounded-lg border border-nx-border bg-nx-surface text-nx-text"
                aria-label="Practice difficulty"
              >
                <option value="all">All levels</option>
                {meta.difficulties.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </label>
          )}
        </div>
      )}

      <AnimatePresence mode="wait">
        {mode === 'coding' ? (
          <motion.div
            key="coding-layout"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="space-y-6"
          >
            <div className="bg-nx-surface border border-slate-200 dark:border-nx-border p-6 rounded-3xl space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 dark:border-nx-border pb-4">
                <div>
                  <h3 className="text-sm font-bold text-nx-text tracking-wider">Practice Coding Templates</h3>
                  <p className="text-[12px] text-nx-text0 mt-1">Select a track template and solve the inline debugging exercises.</p>
                </div>
                <div className="flex gap-2 bg-nx-raised border border-slate-200 dark:border-nx-border p-1 rounded-xl">
                  {(['C', 'C++', 'IoT'] as const).map((lang) => (
                    <button type="button"
                      key={lang}
                      onClick={() => setSelectedLang(lang)}
                      className={`px-3 py-1.5 rounded-lg text-[12px] font-bold transition-all ${
                        selectedLang === lang
                          ? 'bg-blue-600 text-white shadow-md'
                          : 'text-nx-text-muted hover:text-slate-900 dark:hover:text-nx-text'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 bg-nx-raised/40 border border-slate-200 dark:border-nx-border rounded-2xl text-xs space-y-2">
                <span className="text-[12px] font-black text-amber-600 dark:text-amber-500 uppercase tracking-widest">Exercise Description:</span>
                {selectedLang === 'C' && (
                  <p className="text-nx-text-subtle dark:text-nx-text-muted leading-relaxed font-medium">
                    <strong>C bitmasking control register:</strong> You need to set bit 0 and bit 3 of the control register
                    using a bitwise OR operator. Complete the code by making sure <code>SYS_CTRL_REG</code> is correctly modified.
                  </p>
                )}
                {selectedLang === 'C++' && (
                  <p className="text-nx-text-subtle dark:text-nx-text-muted leading-relaxed font-medium">
                    <strong>C++ class instance allocation:</strong> Instantiate the <code>TempSensor</code> class with a starting temperature
                    of <code>24.5</code>. Ensure the printed output matches the target specification.
                  </p>
                )}
                {selectedLang === 'IoT' && (
                  <p className="text-nx-text-subtle dark:text-nx-text-muted leading-relaxed font-medium">
                    <strong>IoT publisher telemetry event:</strong> Trigger the ESP32 setup configuration, and then print
                    the telemetry publish event matching the required output format.
                  </p>
                )}
              </div>

              <CodePlayground
                key={selectedLang}
                initialCode={codingTemplates[selectedLang].initialCode}
                language={codingTemplates[selectedLang].language}
                expectedOutput={codingTemplates[selectedLang].expectedOutput}
              />
            </div>

            {codingChallenges.length > 0 && (
              <div className="bg-nx-surface border border-slate-200 dark:border-nx-border p-6 rounded-3xl space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-nx-text tracking-wider">Practice from Challenge Library</h3>
                  <p className="text-[12px] text-nx-text0 mt-1">Open any course challenge with automated tests and hints.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {codingChallenges.slice(0, 12).map((c) => (
                    <button type="button"
                      key={c.id}
                      onClick={() => navigate(`/challenges/${c.id}`)}
                      className="text-left p-3 rounded-xl border border-nx-border hover:border-emerald-500/50 transition flex items-center justify-between gap-2"
                    >
                      <span className="min-w-0">
                        <span className="block text-xs font-bold text-nx-text truncate">{c.title}</span>
                        <span className="block text-[12px] text-nx-text0">{c.challengeType} · {c.courseTitle}{c.week ? ` · Week ${c.week}` : ''}</span>
                      </span>
                      <span className={`text-[12px] font-semibold ${c.completed ? 'text-emerald-500' : 'text-nx-text-muted'}`}>
                        {c.completed ? 'Done' : 'Open'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        ) : !results ? (
          <motion.div
            key="quiz-layout"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="grid grid-cols-1 lg:grid-cols-4 gap-8"
          >
            {/* Left Column: Navigator Panel */}
            <div className="lg:col-span-1 bg-nx-surface border border-slate-200 dark:border-nx-border p-6 rounded-3xl space-y-6 self-start shadow-xl">
              <div>
                <h3 className="text-xs font-extrabold text-nx-text-muted tracking-tight">Question Navigator</h3>
                <p className="text-[12px] text-nx-text0 mt-1">Jump to any question instantly.</p>
              </div>

              {/* M-046 — 44px touch targets (RB-18). flex-wrap (not a fixed
                  5-col grid) so a 44px button is guaranteed at every width
                  without overflowing the narrow lg sidebar. */}
              <div className="flex flex-wrap gap-2">
                {questions.map((q, idx) => {
                  const isAnswered = answers[q.id] !== undefined;
                  const isActive = idx === currentIdx;

                  return (
                    <button type="button"
                      key={q.id}
                      onClick={() => setCurrentIdx(idx)}
                      className={`w-11 h-11 rounded-xl font-bold text-xs flex items-center justify-center transition-all ${
                        isActive
                          ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20 border border-emerald-400'
                          : isAnswered
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 text-nx-success'
                          : 'bg-nx-raised border border-slate-200 dark:border-nx-border text-nx-text-subtle dark:text-nx-text-muted hover:bg-slate-100 dark:hover:bg-nx-raised'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <div className="border-t border-slate-200 dark:border-nx-border pt-4 space-y-2">
                <div className="flex items-center gap-2 text-[12px] font-bold text-nx-text-muted">
                  <div className="w-3 h-3 bg-emerald-500 rounded"></div> Current Question
                </div>
                <div className="flex items-center gap-2 text-[12px] font-bold text-nx-text-muted">
                  <div className="w-3 h-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 rounded"></div> Solved Question
                </div>
                <div className="flex items-center gap-2 text-[12px] font-bold text-nx-text-muted">
                  <div className="w-3 h-3 bg-nx-raised border border-slate-200 dark:border-nx-border rounded"></div> Unanswered
                </div>
              </div>
            </div>

            {/* Right Column: Question Card Panel */}
            <div className="lg:col-span-3 space-y-6">
              <div className="bg-nx-surface border border-slate-200 dark:border-nx-border rounded-3xl p-6 md:p-8 shadow-xl space-y-6 relative overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-nx-border pb-4">
                  <span className="text-[12px] font-semibold text-nx-text0 tracking-wider font-mono">
                    Topic: {currentQuestion.topic}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[12px] font-semibold ${
                    currentQuestion.difficulty === 'Easy'
                      ? 'bg-nx-success/10 text-nx-success border border-emerald-200 dark:border-emerald-500/25'
                      : currentQuestion.difficulty === 'Medium'
                      ? 'bg-nx-accent/10 text-nx-primary border border-amber-200 dark:border-amber-500/25'
                      : 'bg-rose-50 dark:bg-rose-500/10 text-nx-danger border border-rose-200 dark:border-rose-500/25'
                  }`}>
                    {currentQuestion.difficulty}
                  </span>
                </div>

                <div className="space-y-6">
                  <h2 className="text-lg md:text-xl font-bold text-nx-text leading-relaxed">
                    {currentIdx + 1}. {currentQuestion.text}
                  </h2>

                  <div className="grid gap-3 pt-2">
                    {currentQuestion.options.map((opt, oIdx) => {
                      const isSelected = answers[currentQuestion.id] === opt;
                      return (
                        <button type="button"
                          key={oIdx}
                          onClick={() => handleOptionSelect(currentQuestion.id, opt)}
                          className={`text-left p-4 rounded-2xl border transition-all flex items-center gap-4 ${
                            isSelected
                              ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-500/50 text-emerald-700 dark:text-emerald-100 shadow-inner'
                              : 'bg-white dark:bg-nx-raised border-slate-200 dark:border-nx-border text-nx-text-muted hover:bg-slate-50 dark:hover:bg-nx-raised dark:hover:border-nx-border'
                          }`}
                        >
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            isSelected ? 'border-emerald-500' : 'border-slate-300 dark:border-nx-border-strong'
                          }`}>
                            {isSelected && <div className="w-2.5 h-2.5 rounded-full bg-emerald-500"></div>}
                          </div>
                          <span className="text-sm font-medium leading-relaxed">{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Navigator Actions bar */}
              <div className="flex items-center justify-between gap-2">
                <button type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((p) => p - 1)}
                  className={`px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1 transition ${
                    currentIdx === 0
                      ? 'bg-nx-raised/40 text-nx-text-muted dark:text-nx-text-subtle cursor-not-allowed border-slate-200 dark:border-nx-border'
                      : 'bg-nx-surface hover:bg-slate-50 dark:hover:bg-nx-raised text-nx-text-muted border-slate-200 dark:border-nx-border'
                  }`}
                >
                  <ChevronLeft size={16} /> Prev
                </button>

                <button type="button"
                  onClick={() => submitTest(false)}
                  disabled={submitting}
                  className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black rounded-xl text-xs uppercase tracking-widest shadow-lg shadow-emerald-600/20 dark:shadow-emerald-900/30 flex items-center gap-2 hover:-translate-y-0.5 transition-all"
                >
                  Submit Practice Set
                </button>

                <button type="button"
                  disabled={currentIdx === questions.length - 1}
                  onClick={() => setCurrentIdx((p) => p + 1)}
                  className={`px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1 transition ${
                    currentIdx === questions.length - 1
                      ? 'bg-nx-raised/40 text-nx-text-muted dark:text-nx-text-subtle cursor-not-allowed border-slate-200 dark:border-nx-border'
                      : 'bg-nx-surface hover:bg-slate-50 dark:hover:bg-nx-raised text-nx-text-muted border-slate-200 dark:border-nx-border'
                  }`}
                >
                  Next <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="results-layout"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="space-y-8"
          >
            {/* Header Results Score Card */}
            <div className={`p-8 md:p-12 rounded-3xl border text-center shadow-2xl relative overflow-hidden ${
              results.accuracy >= 60
                ? 'bg-gradient-to-b from-emerald-50 dark:from-emerald-950/80 to-white dark:to-slate-900 border-emerald-200 dark:border-emerald-500/30'
                : 'bg-gradient-to-b from-rose-50 dark:from-rose-950/80 to-white dark:to-slate-900 border-rose-200 dark:border-rose-500/30'
            }`}>
              <div className="absolute top-0 right-0 w-72 h-72 bg-nx-surface/5 dark:bg-white/5 rounded-full blur-3xl"></div>

              <div className="space-y-6 relative z-10">
                <div className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center shadow-inner ${
                  results.accuracy >= 60 ? 'bg-emerald-100 dark:bg-emerald-500/20 text-nx-success' : 'bg-rose-100 dark:bg-rose-500/20 text-nx-danger'
                }`}>
                  {results.accuracy >= 60 ? <Award size={40} /> : <Trophy size={40} />}
                </div>

                <div className="space-y-1">
                  <h2 className="text-3xl md:text-5xl font-extrabold text-nx-text tracking-tight font-mono">
                    {results.accuracy}% Accuracy
                  </h2>
                  <p className="text-sm font-bold text-nx-text-muted">
                    Correct: <strong className="text-nx-text">{results.score}</strong> / {results.totalQuestions} Questions
                  </p>
                </div>

                <div className="inline-block bg-emerald-100 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 px-6 py-2 rounded-2xl text-nx-success text-xs font-bold">
                  Points Earned: +{results.pointsEarned} XP
                </div>

                <p className="text-nx-text0 dark:text-nx-text-muted text-xs max-w-md mx-auto leading-relaxed">
                  {results.accuracy >= 60
                    ? "Fantastic! You are mastering these core concepts. Keep hitting tests to scale up your leaderboard ranks."
                    : "There is room for improvement. Let's analyze the explanations below and give it another try!"}
                </p>

                <div className="flex flex-col sm:flex-row justify-center items-center gap-4 pt-4">
                  <button type="button"
                    onClick={handleRetry}
                    className="px-6 py-3.5 bg-nx-accent hover:bg-nx-accent-strong text-nx-on-accent dark:text-slate-950 font-black rounded-xl text-xs uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-emerald-600/20 dark:shadow-emerald-900/20 transition-all hover:-translate-y-0.5"
                  >
                    <RefreshCw size={14} /> Re-run Practice Arena
                  </button>
                  <button type="button"
                    onClick={() => navigate('/dashboard')}
                    className="px-6 py-3.5 bg-nx-raised hover:bg-slate-200 dark:hover:bg-nx-raised text-slate-700 dark:text-nx-text font-black rounded-xl text-xs uppercase tracking-widest transition-all"
                  >
                    Return to Dashboard
                  </button>
                </div>
              </div>
            </div>

            {/* Explanatory solutions breakdown */}
            <div className="space-y-6 pt-6 border-t border-nx-border">
              <div className="px-2">
                <h3 className="text-lg font-extrabold text-nx-text tracking-wider">Concept Solutions Breakdown</h3>
                <p className="text-xs text-nx-text0 mt-1">Review precise corrections and in-depth hardware/software conceptual explanations.</p>
              </div>

              <div className="space-y-4">
                {results.breakdown.map((item, idx) => (
                  <div
                    key={item.questionId}
                    className={`p-6 rounded-3xl border space-y-4 shadow-xl ${
                      item.isCorrect ? 'bg-emerald-50/60 dark:bg-emerald-950/10 border-emerald-200 dark:border-emerald-900/30' : 'bg-rose-50/60 dark:bg-rose-950/10 border-rose-200 dark:border-rose-900/30'
                    }`}
                  >
                    <div className="flex gap-3">
                      <div className="pt-0.5 shrink-0">
                        {item.isCorrect ? (
                          <CheckCircle2 className="w-5 h-5 text-nx-success" />
                        ) : (
                          <XCircle className="w-5 h-5 text-nx-danger" />
                        )}
                      </div>

                      <div className="space-y-4 w-full">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <h4 className="text-sm font-bold text-nx-text leading-relaxed">
                            {idx + 1}. {item.text}
                          </h4>
                          <span className="text-[12px] uppercase font-black tracking-widest text-nx-text0 font-mono bg-nx-raised border border-slate-200 dark:border-nx-border px-2 py-0.5 rounded">
                            Topic: {item.topic}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="p-4 bg-nx-raised/50 border border-slate-200 dark:border-nx-border rounded-2xl space-y-1">
                            <span className="text-[12px] font-semibold text-nx-text0 block">Your Selected Answer</span>
                            <span className={`text-xs font-medium ${item.isCorrect ? 'text-nx-success font-bold' : 'text-nx-danger'}`}>
                              {item.userAnswer || 'No Answer Submitted'}
                            </span>
                          </div>

                          {!item.isCorrect && (
                            <div className="p-4 bg-nx-raised/50 border border-emerald-200 dark:border-emerald-950/30 rounded-2xl space-y-1">
                              <span className="text-[12px] font-semibold text-nx-success block">Correct Conceptual Answer</span>
                              <span className="text-xs font-bold text-nx-success">{item.correctAnswer}</span>
                            </div>
                          )}
                        </div>

                        {item.explanation && (
                          <div className="p-4 bg-nx-raised/40 border border-slate-200 dark:border-nx-border rounded-2xl space-y-2">
                            <span className="text-[12px] font-semibold text-nx-success block">Conceptual Explanation</span>
                            <p className="text-xs text-nx-text-muted leading-relaxed font-medium">{item.explanation}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {history.length > 0 && (
        <section className="bg-nx-surface border border-slate-200 dark:border-nx-border rounded-3xl p-5 space-y-3">
          <h3 className="text-xs font-extrabold tracking-tight text-nx-text-muted">Recent Practice Attempts · {category}</h3>
          <ul className="divide-y divide-nx-border">
            {history.map((h) => (
              <li key={h.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                <span className="min-w-0 text-nx-text-muted truncate">
                  {new Date(h.createdAt).toLocaleDateString()}
                  {h.topic ? ` · ${h.topic}` : ''}{h.difficulty ? ` · ${h.difficulty}` : ''}
                </span>
                <span className={`font-black ${h.accuracy >= 60 ? 'text-nx-success' : 'text-rose-500'}`}>
                  {h.score}/{h.totalQuestions} · {h.accuracy}%
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </motion.div>
    </PageContainer>
  );
};

export default PracticeArena;
