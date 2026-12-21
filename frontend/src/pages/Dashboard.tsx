import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen, CheckCircle2, TrendingUp, Award, Flame, Zap, ArrowRight, RefreshCw,
  Code, Box, Wifi, Cpu, Globe, Terminal, Database, Wrench, Building2,
  Trophy, BadgeCheck, Map as MapIcon, AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import { useCourses } from '../hooks/useCourses';
import CourseCard from '../components/molecules/CourseCard';
import Skeleton from '../components/atoms/Skeleton';
import PageContainer from '../components/layout/PageContainer';

const courseMetadata: Record<string, any> = {
  'C': { icon: Code },
  'C++': { icon: Box },
  'IoT': { icon: Wifi },
  'Embedded': { icon: Cpu },
  'WebDesign': { icon: Globe },
  'Python': { icon: Terminal },
  'SQL': { icon: Database },
  'CADDED_Mech': { icon: Wrench },
  'CADDED_Civil': { icon: Building2 },
};

/**
 * Student dashboard — fCC-style learning home (P7 UX refinement).
 * Focused on the learner's next step: continue an in-progress course, pick a
 * recommended course, solve the daily challenge and jump to practice/certificates.
 */
const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: coursesData, loading, error: coursesError, refetch: refetchCourses } = useCourses();

  const [daily, setDaily] = useState<any>(null);
  const [dailySolved, setDailySolved] = useState<boolean | null>(null);
  const [dailyFeedback, setDailyFeedback] = useState<string | null>(null);
  const [dailyAnswer, setDailyAnswer] = useState<string | null>(null);
  const [dailyError, setDailyError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get('/practice/daily')
      .then((r) => setDaily(r.data))
      .catch((err) => setDailyError(err.response?.data?.message || 'Daily challenge is unavailable right now.'));
  }, []);

  const submitDailyAnswer = async (answer: string) => {
    try {
      setDailyAnswer(answer);
      const res = await api.post('/practice/daily/submit', { answer });
      if (res.data.alreadySolved) {
        setDailySolved(false);
        setDailyFeedback('Already solved today — come back tomorrow for more XP!');
        return;
      }
      setDailySolved(res.data.correct);
      setDailyFeedback(
        res.data.correct
          ? `Correct! +${res.data.pointsEarned} XP (streak ${res.data.streak}🔥${res.data.milestone ? ' · milestone bonus!' : ''})`
          : `Not quite — correct answer: ${res.data.correctAnswer}`
      );
      setDaily((prev: any) => ({ ...prev, streak: res.data.streak, solvedToday: true }));
    } catch {
      setDailyFeedback('Failed to submit. Please try again.');
    }
  };

  const optionClass = (opt: string) =>
    dailySolved === true && dailyAnswer === opt
      ? 'bg-nx-success/15 border-nx-success text-nx-success'
      : dailySolved === false && dailyAnswer === opt
        ? 'bg-nx-danger/15 border-nx-danger text-nx-danger'
        : dailySolved === false && opt === daily?.question?.correctAnswer
          ? 'bg-nx-success/10 border-nx-success/50 text-nx-success'
          : dailySolved !== null
            ? 'bg-nx-raised/60 border-nx-border text-nx-text-muted'
            : 'bg-nx-surface border-nx-border text-nx-text-muted hover:border-nx-accent hover:text-nx-text';

  if (loading) {
    return (
      <PageContainer maxWidth="max-w-6xl" className="py-8 space-y-8" role="status" aria-label="Loading dashboard">
        <span className="sr-only">Loading your dashboard…</span>
        <div className="space-y-3">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-9 w-72 max-w-full" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <Skeleton className="h-40 w-full rounded-nx-panel" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-32 rounded-nx-card" />)}
        </div>
      </PageContainer>
    );
  }

  const courses = coursesData || [];
  const progresses = user?.progresses || [];
  const findCourse = (id: string) => courses.find((c: any) => c.id === id || c.slug === id);

  const activeTracks = progresses
    .filter((p: any) => p.progress > 0 && p.progress < 100)
    .map((p: any) => ({ ...p, course: findCourse(p.courseId) }))
    .filter((p: any) => p.course);

  const completedTracks = progresses
    .filter((p: any) => p.progress === 100)
    .map((p: any) => ({ ...p, course: findCourse(p.courseId) }))
    .filter((p: any) => p.course);

  const latestActiveCourse = activeTracks.length > 0
    ? {
        id: activeTracks[0].course.id || activeTracks[0].courseId,
        title: activeTracks[0].course.title,
        progress: activeTracks[0].progress,
        weekCompleted: activeTracks[0].weekCompleted || 0,
        totalWeeks: activeTracks[0].course.moduleCount || activeTracks[0].course.modules?.length,
      }
    : null;

  const totalQuizzesPassed = user?.results?.filter((r: any) => r.passed).length || 0;
  const totalQuizzesAttempted = user?.results?.length || 0;
  const quizAccuracy = totalQuizzesAttempted > 0 ? Math.round((totalQuizzesPassed / totalQuizzesAttempted) * 100) : null;
  const xpLevel = Math.floor((user?.points || 0) / 150) + 1;
  const streakDays = daily?.streak ?? (totalQuizzesPassed > 0 ? 1 : 0);

  const enrolledIds = new Set(progresses.map((p: any) => p.courseId));
  const enrolledCourses = [
    ...activeTracks,
    ...completedTracks,
  ];
  const recommended = courses.filter((c: any) => !enrolledIds.has(c.id)).slice(0, 4);
  const catalogGrid = enrolledCourses.length > 0
    ? enrolledCourses
    : courses.slice(0, 4);

  const stats = [
    { icon: BookOpen, label: 'In progress', value: activeTracks.length },
    { icon: CheckCircle2, label: 'Completed', value: completedTracks.length },
    { icon: TrendingUp, label: 'Quizzes passed', value: totalQuizzesPassed, hint: quizAccuracy !== null ? `${quizAccuracy}% accuracy` : null },
    { icon: Award, label: 'Total XP', value: user?.points || 0, hint: `Level ${xpLevel}` },
  ];

  return (
    <PageContainer maxWidth="max-w-6xl" className="py-8 space-y-10">
      {/* Welcome header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-nx-primary">Dashboard</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-nx-text">
            Welcome back, {user?.name?.split(' ')[0] || 'Learner'}
          </h1>
          <p className="text-sm text-nx-text-muted">
            Pick up where you left off, or start a new free course today.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-nx-accent/10 border border-nx-accent/40 text-nx-primary">
            <Flame size={14} aria-hidden="true" /> {streakDays}-day streak
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-nx-surface border border-nx-border text-nx-text-muted">
            <Zap size={14} aria-hidden="true" /> {user?.points || 0} XP
          </span>
        </div>
      </header>

      {/* Continue learning */}
      <section aria-labelledby="continue-heading">
        <div className="rounded-nx-panel border border-nx-accent/40 bg-nx-surface p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="min-w-0 space-y-2">
            <p id="continue-heading" className="text-xs font-semibold uppercase tracking-[0.16em] text-nx-primary">
              {latestActiveCourse ? 'Continue learning' : 'Start learning'}
            </p>
            {latestActiveCourse ? (
              <>
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-nx-text">{latestActiveCourse.title}</h2>
                <div className="flex items-center gap-3 max-w-xl">
                  <div className="h-2 flex-1 rounded-full bg-nx-raised overflow-hidden">
                    <div className="h-full rounded-full bg-nx-accent" style={{ width: `${latestActiveCourse.progress}%` }} />
                  </div>
                  <span className="text-xs font-bold font-mono text-nx-primary shrink-0">{latestActiveCourse.progress}%</span>
                </div>
                <p className="text-xs text-nx-text-muted">
                  Chapter {latestActiveCourse.weekCompleted + 1}{latestActiveCourse.totalWeeks ? ` of ${latestActiveCourse.totalWeeks}` : ''} — keep going!
                </p>
              </>
            ) : (
              <>
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-nx-text">Ready to learn something new?</h2>
                <p className="text-sm text-nx-text-muted max-w-xl">
                  Every course, quiz and lab on EduNexus Pro is free. Pick a track from the catalog and start at your own pace.
                </p>
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate(latestActiveCourse ? `/course/${latestActiveCourse.id}` : '/courses')}
              className="inline-flex items-center gap-2 bg-nx-accent hover:bg-nx-accent-strong text-nx-on-accent font-bold text-sm px-5 py-3 rounded-nx-control transition-colors"
            >
              {latestActiveCourse ? 'Resume course' : 'Browse courses'} <ArrowRight size={16} aria-hidden="true" />
            </button>
            {!latestActiveCourse && (
              <Link
                to="/paths"
                className="inline-flex items-center gap-2 border border-nx-border-strong text-nx-text hover:bg-nx-raised font-semibold text-sm px-5 py-3 rounded-nx-control transition-colors"
              >
                Learning paths
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Compact stats */}
      <section aria-label="Your progress" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-nx-card border border-nx-border bg-nx-surface p-4 flex items-center gap-3">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-nx-control bg-nx-raised text-nx-primary shrink-0">
              <stat.icon size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xl font-extrabold text-nx-text leading-none">{stat.value}</p>
              <p className="text-[12px] text-nx-text-subtle mt-1 truncate">{stat.label}</p>
              {stat.hint && <p className="text-[12px] text-nx-primary font-semibold truncate">{stat.hint}</p>}
            </div>
          </div>
        ))}
      </section>

      {/* Courses */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-nx-text">
              {enrolledCourses.length > 0 ? 'Your courses' : 'Start with a free course'}
            </h2>
            <p className="text-sm text-nx-text-muted mt-1">
              {enrolledCourses.length > 0
                ? 'Courses you have started or completed.'
                : 'Popular free tracks from the EduNexus catalog.'}
            </p>
          </div>
          <Link to="/courses" className="inline-flex items-center gap-1.5 text-sm font-semibold text-nx-signal hover:text-nx-primary transition-colors shrink-0">
            All courses <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>

        {coursesError ? (
          <div role="alert" className="rounded-nx-card border border-nx-danger/30 bg-nx-danger/10 p-6 text-center space-y-3">
            <AlertTriangle className="text-nx-danger mx-auto" size={28} aria-hidden="true" />
            <p className="text-sm font-bold text-nx-text">Couldn't load courses</p>
            <p className="text-xs text-nx-text-muted">{coursesError}</p>
            <button
              type="button"
              onClick={() => refetchCourses()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-nx-control border border-nx-border-strong text-nx-text text-xs font-semibold hover:bg-nx-raised transition-colors"
            >
              <RefreshCw size={13} aria-hidden="true" /> Try again
            </button>
          </div>
        ) : catalogGrid.length === 0 ? (
          <div className="rounded-nx-card border border-nx-border bg-nx-surface p-8 text-center space-y-2">
            <BookOpen className="text-nx-text-subtle mx-auto" size={28} aria-hidden="true" />
            <p className="text-sm font-bold text-nx-text">No courses published yet</p>
            <p className="text-xs text-nx-text-muted">New free courses will appear here as soon as they are published.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {catalogGrid.map((item: any) => {
              const isEnrolledEntry = Boolean(item.course);
              const course = isEnrolledEntry ? item.course : item;
              const progressInfo = isEnrolledEntry
                ? { progress: item.progress || 0, weekCompleted: item.weekCompleted || 0, completed: Boolean(item.completed || item.progress === 100) }
                : { progress: 0, weekCompleted: 0, completed: false };
              const metadata = courseMetadata[course.id] || { icon: BookOpen };
              return (
                <CourseCard
                  key={course.id}
                  id={course.id}
                  slug={course.slug}
                  title={course.title}
                  desc={course.description || course.shortDescription || 'Free, structured course with lessons, quizzes and coding practice.'}
                  icon={metadata.icon}
                  progress={progressInfo.progress}
                  weekCompleted={progressInfo.weekCompleted}
                  totalWeeks={course.moduleCount || course.modules?.length}
                  completed={progressInfo.completed}
                  type="dashboard"
                  onAction={(key) => navigate(`/course/${key}`)}
                />
              );
            })}
          </div>
        )}

        {/* Recommended courses when the learner already has active/completed ones */}
        {enrolledCourses.length > 0 && recommended.length > 0 && !coursesError && (
          <div className="pt-4 space-y-4">
            <div className="flex items-end justify-between gap-3">
              <h2 className="text-lg font-bold tracking-tight text-nx-text">Recommended next</h2>
              <Link to="/courses" className="text-sm font-semibold text-nx-signal hover:text-nx-primary transition-colors">
                View all →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {recommended.map((course: any) => {
                const metadata = courseMetadata[course.id] || { icon: BookOpen };
                return (
                  <CourseCard
                    key={course.id}
                    id={course.id}
                    slug={course.slug}
                    title={course.title}
                    desc={course.description || course.shortDescription || 'Free, structured course with lessons, quizzes and coding practice.'}
                    icon={metadata.icon}
                    type="dashboard"
                    onAction={(key) => navigate(`/course/${key}`)}
                  />
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Daily challenge + quick links */}
      <div className="grid lg:grid-cols-3 gap-5">
        <section className="lg:col-span-2 rounded-nx-panel border border-nx-border bg-nx-surface p-6">
          {dailyError ? (
            <div className="space-y-1">
              <h2 className="text-base font-bold text-nx-text">Daily Coding Challenge</h2>
              <p className="text-sm text-nx-text-muted">{dailyError}</p>
            </div>
          ) : !daily ? (
            <div className="space-y-3" role="status" aria-label="Loading daily challenge">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-full" />
              <div className="grid sm:grid-cols-2 gap-2 pt-2">
                <Skeleton className="h-10 rounded-nx-card" />
                <Skeleton className="h-10 rounded-nx-card" />
                <Skeleton className="h-10 rounded-nx-card" />
                <Skeleton className="h-10 rounded-nx-card" />
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <Flame size={18} className="text-nx-primary" aria-hidden="true" />
                  <h2 className="text-base font-bold text-nx-text">Daily Coding Challenge</h2>
                  <span className="px-2 py-0.5 rounded-full bg-nx-accent/10 border border-nx-accent/40 text-nx-primary text-[12px] font-semibold">
                    Streak {daily.streak}
                  </span>
                </div>
                <span className="text-[12px] text-nx-text-subtle">
                  {daily.bonusOnNextMilestone === 0 ? 'Milestone ready!' : `${daily.bonusOnNextMilestone} days to bonus XP`}
                </span>
              </div>
              <p className="text-[15px] font-semibold text-nx-text leading-snug">{daily.question.text}</p>
              <p className="text-[12px] text-nx-text-subtle mt-1 mb-3">
                {daily.question.topic} · {daily.question.difficulty}
              </p>
              <div className="grid sm:grid-cols-2 gap-2">
                {(daily.question.options || []).map((opt: string, i: number) => (
                  <button
                    type="button"
                    key={i}
                    disabled={daily.solvedToday || dailySolved !== null}
                    onClick={() => submitDailyAnswer(opt)}
                    className={`text-left px-3.5 py-2.5 rounded-nx-card border text-sm font-medium transition-colors disabled:cursor-not-allowed ${optionClass(opt)}`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              {dailySolved !== null && dailyFeedback && (
                <p className={`mt-3 text-sm font-semibold ${dailySolved ? 'text-nx-success' : 'text-nx-danger'}`}>{dailyFeedback}</p>
              )}
              {daily.solvedToday && dailySolved === null && (
                <p className="mt-3 text-sm font-semibold text-nx-success">✓ Solved today — come back tomorrow to keep your streak!</p>
              )}
            </>
          )}
        </section>

        <section className="rounded-nx-panel border border-nx-border bg-nx-surface p-6 space-y-3">
          <h2 className="text-base font-bold text-nx-text">Keep going</h2>
          <div className="grid gap-2">
            <Link to="/practice/arena" className="flex items-center gap-3 p-3 rounded-nx-card border border-nx-border hover:border-nx-accent/60 hover:bg-nx-raised transition-colors">
              <Trophy size={18} className="text-nx-primary shrink-0" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-nx-text">Practice Arena</span>
                <span className="block text-xs text-nx-text-subtle">Quizzes, coding practice &amp; timed challenges</span>
              </span>
            </Link>
            <Link to="/certificate" className="flex items-center gap-3 p-3 rounded-nx-card border border-nx-border hover:border-nx-accent/60 hover:bg-nx-raised transition-colors">
              <BadgeCheck size={18} className="text-nx-success shrink-0" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-nx-text">My Certificates</span>
                <span className="block text-xs text-nx-text-subtle">View, download or verify credentials</span>
              </span>
            </Link>
            <Link to="/paths" className="flex items-center gap-3 p-3 rounded-nx-card border border-nx-border hover:border-nx-accent/60 hover:bg-nx-raised transition-colors">
              <MapIcon size={18} className="text-nx-signal shrink-0" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-nx-text">Learning Paths</span>
                <span className="block text-xs text-nx-text-subtle">Structured tracks from start to finish</span>
              </span>
            </Link>
          </div>
        </section>
      </div>
    </PageContainer>
  );
};

export default Dashboard;
