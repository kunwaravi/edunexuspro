import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, BookOpen, BookMarked, CheckCircle2, CircuitBoard, Code2, FileText,
  GraduationCap, LayoutGrid, PencilRuler, ShieldCheck, Sparkles, Terminal,
} from 'lucide-react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import PageContainer from '../components/layout/PageContainer';
import Button from '../components/atoms/Button';
import Card from '../components/atoms/Card';
import Skeleton from '../components/atoms/Skeleton';
import EmptyState from '../components/atoms/EmptyState';
import ErrorState from '../components/atoms/ErrorState';
import CourseCard from '../components/molecules/CourseCard';
import { coursesConfig } from '../config/courses';
import { useCourses } from '../hooks/useCourses';

const WHY_ITEMS = [
  {
    icon: BookOpen,
    title: 'Structured lessons',
    desc: 'Multi-module tracks that build in order — each topic closes with a quiz so gaps surface early.',
  },
  {
    icon: Terminal,
    title: 'Hands-on practice',
    desc: 'Coding challenges, a browser code lab and timed practice arenas — not slideware.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified certificates',
    desc: 'Every certificate carries a unique credential ID and QR code that anyone can check publicly.',
  },
  {
    icon: GraduationCap,
    title: 'Self-paced & free',
    desc: 'No batches, no class timings and no paywalls on learning. Start today and progress at your pace.',
  },
];

const LEARNING_PATHS = [
  {
    id: 'web',
    title: 'Web Developer',
    desc: 'Build modern websites and apps — from your first HTML page to full React interfaces.',
    icon: Code2,
    courses: ['HTML & CSS', 'JavaScript', 'React', 'Node.js'],
    category: 'web-development',
  },
  {
    id: 'embedded',
    title: 'Embedded Engineer',
    desc: 'Program microcontrollers and connect the physical world to software — C, embedded systems and IoT.',
    icon: CircuitBoard,
    courses: ['C & Systems Programming', 'Embedded Systems & RTOS', 'IoT & Smart Interfacing'],
    category: 'embedded-systems',
  },
  {
    id: 'office',
    title: 'Office Professional',
    desc: 'From zero to confident documents, spreadsheets and presentations — the foundation of every desk job.',
    icon: FileText,
    courses: ['Computer Fundamentals', 'MS Word', 'MS Excel', 'MS PowerPoint'],
    category: 'computer-office',
  },
  {
    id: 'cad',
    title: 'CAD Designer',
    desc: 'Draft, model and visualise — from 2D technical drawings to parametric 3D solid design.',
    icon: PencilRuler,
    courses: ['AutoCAD 2D', 'Civil CADD', 'Mechanical CADD'],
    category: 'cad-design',
  },
];

const HOW_IT_WORKS = [
  {
    title: 'Choose a course',
    desc: 'Browse the catalog and pick a track — or follow a curated learning path if you are starting from zero.',
  },
  {
    title: 'Learn for free',
    desc: 'Work through the modules at your own pace, with each topic backed by notes and a practice quiz.',
  },
  {
    title: 'Practise and test',
    desc: 'Reinforce each module with coding challenges and the practice arena before the final assessment.',
  },
  {
    title: 'Get certified',
    desc: 'Pass the final exam, then optionally pay for certificate issuance and share your public QR credential.',
  },
];

const Home = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: courses, categories, loading, error, refetch } = useCourses('all');

  const [stats, setStats] = useState<{
    students: number | null;
    courses: number | null;
    modules: number | null;
    quizzes: number | null;
  }>({ students: null, courses: null, modules: null, quizzes: null });

  useEffect(() => {
    api.get('/stats')
      .then((res) => setStats({
        students: res.data?.students ?? null,
        courses: res.data?.courses ?? null,
        modules: res.data?.modules ?? null,
        quizzes: res.data?.quizzes ?? null,
      }))
      .catch(() => { /* keep placeholders; never invent numbers */ });
  }, []);

  const mappedCourses = useMemo(() => (courses || []).map((c: any) => {
    const conf = coursesConfig.find((x) => x.id === c.id);
    return {
      id: c.id,
      slug: c.slug,
      title: c.title,
      desc: c.description || c.shortDescription || 'Free, structured course with lessons, quizzes and coding practice.',
      icon: conf?.icon,
      color: conf?.colorDark,
      difficulty: c.difficulty,
      categoryName: c.category?.name,
      duration: c.duration,
      moduleCount: c.moduleCount,
      certificateAvailable: c.certificateAvailable,
      featured: c.featured,
      price: c.price,
      banner: c.banner,
      comingSoon: c.comingSoon,
      tags: c.tags || [],
    };
  }), [courses]);

  const featuredCourses = useMemo(() => {
    const featured = mappedCourses.filter((c: any) => c.featured);
    return (featured.length > 0 ? featured : mappedCourses).slice(0, 6);
  }, [mappedCourses]);

  const startPath = user ? '/dashboard' : '/courses';
  const courseCount = stats.courses ?? (loading ? null : courses.length);

  return (
    <PageContainer maxWidth="max-w-7xl" className="py-4 space-y-20">
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative text-center pt-10 sm:pt-16 pb-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-nx-border bg-nx-surface text-nx-primary text-xs font-semibold">
          <Sparkles size={13} aria-hidden="true" /> Free engineering learning platform
        </div>

        <h1 className="mt-5 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-nx-text leading-[1.08] max-w-4xl mx-auto">
          Learn to code. Build real projects.{' '}
          <span className="text-nx-primary">Get certified.</span>
        </h1>

        <p className="mt-5 max-w-2xl mx-auto text-base sm:text-lg text-nx-text-muted leading-relaxed">
          EduNexus Pro is a free, self-paced learning platform for engineering students and developers.
          Lessons, quizzes, coding labs and final exams are always free — you only pay if you want a
          verified certificate.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button
            size="lg"
            variant="accent"
            onClick={() => navigate(startPath)}
            rightIcon={<ArrowRight size={16} />}
          >
            {user ? 'Continue learning' : 'Start learning — it’s free'}
          </Button>
          <Link
            to="/courses"
            className="group inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[52px] px-6 py-3.5 rounded-nx-card border border-nx-border-strong bg-nx-surface text-nx-text text-base font-bold hover:border-nx-accent hover:bg-nx-raised transition-all duration-200 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nx-focus/60"
          >
            <BookOpen size={18} className="text-nx-signal" aria-hidden="true" />
            Browse courses
            <ArrowRight size={16} className="text-nx-text-subtle transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
          <Link
            to="/paths"
            className="group inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[52px] px-6 py-3.5 rounded-nx-card border border-nx-border-strong bg-nx-surface text-nx-text text-base font-bold hover:border-nx-accent hover:bg-nx-raised transition-all duration-200 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nx-focus/60"
          >
            <BookMarked size={18} className="text-nx-primary" aria-hidden="true" />
            Learning paths
            <ArrowRight size={16} className="text-nx-text-subtle transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>

        <p className="mt-4 text-xs text-nx-text-subtle">
          No paywalls on learning &nbsp;·&nbsp; Self-paced &nbsp;·&nbsp; Built for beginners
        </p>

        {/* Original hero code panel */}
        <div className="mt-12 max-w-2xl mx-auto text-left rounded-nx-panel border border-nx-border bg-nx-surface shadow-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 bg-nx-raised border-b border-nx-border">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-nx-danger/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-nx-warning/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-nx-success/80" />
            </div>
            <span className="text-[12px] font-mono text-nx-text-subtle">start-learning.js</span>
          </div>
          <pre className="p-5 text-[13px] sm:text-sm font-mono leading-relaxed text-nx-text-muted overflow-x-auto">
            <code>
              <span className="text-nx-signal">const</span> journey = <span className="text-nx-primary">await</span> edunexus.startLearning({'{'}
              {'\n  '}track: <span className="text-nx-success">'web-development'</span>,
              {'\n  '}learningCost: <span className="text-nx-success">'free'</span>,
              {'\n  '}pace: <span className="text-nx-success">'your own'</span>,
              {'\n  '}certificate: <span className="text-nx-primary">'optional, after final exam'</span>,
              {'\n'}{'}'});
              {'\n\n'}<span className="text-nx-text-subtle">// lessons → quizzes → labs → final exam → verified certificate</span>
            </code>
          </pre>
          <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-nx-border text-[12px] font-medium text-nx-text-muted">
            {['Lessons', 'Quizzes', 'Coding labs', 'Certificate'].map((label) => (
              <span key={label} className="flex items-center justify-center gap-1.5 py-2.5 border-r last:border-r-0 border-nx-border">
                <CheckCircle2 size={13} className="text-nx-success" aria-hidden="true" /> {label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Proof strip (real DB stats only) ─────────────────────────────── */}
      {(courseCount !== null || stats.students || stats.modules || stats.quizzes) && (
        <section aria-label="Platform numbers" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {courseCount !== null && (
            <div className="rounded-nx-card border border-nx-border bg-nx-surface p-5 text-center">
              <p className="text-2xl sm:text-3xl font-extrabold text-nx-primary">{courseCount}</p>
              <p className="text-xs text-nx-text-muted mt-1">Free courses</p>
            </div>
          )}
          {!!stats.modules && (
            <div className="rounded-nx-card border border-nx-border bg-nx-surface p-5 text-center">
              <p className="text-2xl sm:text-3xl font-extrabold text-nx-primary">{stats.modules}</p>
              <p className="text-xs text-nx-text-muted mt-1">Lessons &amp; modules</p>
            </div>
          )}
          {!!stats.quizzes && (
            <div className="rounded-nx-card border border-nx-border bg-nx-surface p-5 text-center">
              <p className="text-2xl sm:text-3xl font-extrabold text-nx-primary">{stats.quizzes}</p>
              <p className="text-xs text-nx-text-muted mt-1">Quiz questions</p>
            </div>
          )}
          {!!stats.students && (
            <div className="rounded-nx-card border border-nx-border bg-nx-surface p-5 text-center">
              <p className="text-2xl sm:text-3xl font-extrabold text-nx-primary">{stats.students}</p>
              <p className="text-xs text-nx-text-muted mt-1">Registered learners</p>
            </div>
          )}
        </section>
      )}

      {/* ── Why EduNexus ─────────────────────────────────────────────────── */}
      <section id="why-edunexus" className="space-y-8">
        <div className="text-center space-y-2 max-w-2xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-nx-text">
            Everything you need to go from zero to job-ready
          </h2>
          <p className="text-nx-text-muted text-sm sm:text-base">
            Learning is completely free. Practice is built in. Certification is optional and verified.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {WHY_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="p-6 space-y-3 border-nx-border h-full" variant="default">
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-nx-control bg-nx-accent/10 border border-nx-primary/30 text-nx-primary">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <h3 className="text-base font-bold text-nx-text">{item.title}</h3>
                <p className="text-nx-text-muted text-sm leading-relaxed">{item.desc}</p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* ── Featured courses ─────────────────────────────────────────────── */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-3xl font-extrabold tracking-tight text-nx-text">Featured courses</h2>
            <p className="text-nx-text-muted text-sm">
              Popular tracks from the catalog — start any course for free.
            </p>
          </div>
          <Link
            to="/courses"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-nx-signal hover:text-nx-primary transition-colors shrink-0"
          >
            View all courses <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="rounded-nx-card border border-nx-border bg-nx-surface overflow-hidden">
                <Skeleton className="h-36 w-full rounded-none" />
                <div className="p-5 space-y-3">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-9 w-full mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <ErrorState
            title="Couldn't load the course catalog"
            message="Courses are temporarily unavailable. Please try again."
            onRetry={() => refetch()}
          />
        ) : featuredCourses.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No courses published yet"
            description="New courses will appear here as soon as they are published."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <h2 className="sr-only">Featured course list</h2>
            {featuredCourses.map((c: any) => (
              <CourseCard
                key={c.id}
                type="catalog"
                id={c.id}
                slug={c.slug}
                title={c.title}
                desc={c.desc}
                icon={c.icon}
                color={c.color}
                difficulty={c.difficulty}
                categoryName={c.categoryName}
                duration={c.duration}
                moduleCount={c.moduleCount}
                certificateAvailable={c.certificateAvailable}
                featured={c.featured}
                price={c.price}
                banner={c.banner}
                comingSoon={c.comingSoon}
                tags={c.tags}
                onAction={(key) => navigate(`/course/${key}`)}
              />
            ))}
          </div>
        )}
      </section>

      {/* ── Browse by category ───────────────────────────────────────────── */}
      {categories.length > 1 && (
        <section className="space-y-6">
          <div className="space-y-1">
            <h2 className="text-3xl font-extrabold tracking-tight text-nx-text">Browse by category</h2>
            <p className="text-nx-text-muted text-sm">Pick a topic and jump straight into its free courses.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {categories.filter((cat) => cat.slug !== 'all').map((cat) => (
              <Link
                key={cat.slug}
                to={`/courses?category=${encodeURIComponent(cat.slug)}`}
                className="group flex items-center justify-between gap-3 rounded-nx-card border border-nx-border bg-nx-surface px-4 py-3.5 hover:border-nx-primary/60 transition-colors"
              >
                <span className="flex items-center gap-2.5 text-sm font-semibold text-nx-text">
                  <LayoutGrid size={16} className="text-nx-signal" aria-hidden="true" />
                  {cat.name}
                </span>
                <ArrowRight size={15} className="text-nx-text-subtle group-hover:text-nx-primary transition-colors" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Learning paths ───────────────────────────────────────────────── */}
      <section id="learning-paths" className="space-y-6 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-3xl font-extrabold tracking-tight text-nx-text">Choose your learning path</h2>
            <p className="text-nx-text-muted text-sm">Curated sequences of real catalog courses — follow one end to end.</p>
          </div>
          <Link
            to="/paths"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-nx-signal hover:text-nx-primary transition-colors shrink-0"
          >
            <BookMarked size={15} aria-hidden="true" /> All learning paths
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {LEARNING_PATHS.map((path) => {
            const Icon = path.icon;
            return (
              <Card key={path.id} className="p-6 space-y-4 border-nx-border h-full" variant="default">
                <div className="flex items-start gap-3">
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded-nx-control bg-nx-raised border border-nx-border text-nx-primary shrink-0">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-nx-text">{path.title}</h3>
                    <p className="text-nx-text-muted text-sm leading-relaxed mt-1">{path.desc}</p>
                  </div>
                </div>
                <ul className="grid sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-nx-text-muted">
                  {path.courses.map((course) => (
                    <li key={course} className="flex items-center gap-1.5">
                      <CheckCircle2 size={12} className="text-nx-success shrink-0" aria-hidden="true" />
                      {course}
                    </li>
                  ))}
                </ul>
                <div className="pt-3 border-t border-nx-border flex items-center justify-between gap-3">
                  <Link
                    to={`/courses?category=${encodeURIComponent(path.category)}`}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-nx-signal hover:text-nx-primary transition-colors"
                  >
                    Explore path <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                  <span className="text-[12px] text-nx-text-subtle">Free to start</span>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────────────────── */}
      <section className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-3xl font-extrabold tracking-tight text-nx-text">How EduNexus works</h2>
          <p className="text-nx-text-muted text-sm">Four simple steps from your first lesson to a verified credential.</p>
        </div>
        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {HOW_IT_WORKS.map((step, idx) => (
            <li key={step.title} className="rounded-nx-card border border-nx-border bg-nx-surface p-5 space-y-2">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-nx-accent text-nx-on-accent text-sm font-extrabold">
                {idx + 1}
              </span>
              <h3 className="text-base font-bold text-nx-text">{step.title}</h3>
              <p className="text-nx-text-muted text-sm leading-relaxed">{step.desc}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ── Public verification band ─────────────────────────────────────── */}
      <section className="rounded-nx-panel border border-nx-border bg-nx-surface p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-start gap-3">
          <ShieldCheck size={26} className="text-nx-success shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-xl font-bold text-nx-text">Every certificate is publicly verifiable</h2>
            <p className="text-nx-text-muted text-sm mt-1 max-w-2xl leading-relaxed">
              Share your credential ID or QR code with colleges and employers — anyone can check its
              authenticity on our public verification page without logging in.
            </p>
          </div>
        </div>
        <Button variant="outline" onClick={() => navigate('/verify')} className="shrink-0">
          Verify a certificate
        </Button>
      </section>

      {/* ── Final CTA ────────────────────────────────────────────────────── */}
      <section className="text-center space-y-4 py-4">
        <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-nx-text">
          Ready to start learning?
        </h2>
        <p className="text-nx-text-muted text-sm sm:text-base max-w-xl mx-auto">
          Join EduNexus Pro and start your first course today. Every lesson, quiz and lab is free.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Button
            size="lg"
            variant="accent"
            onClick={() => navigate(user ? '/dashboard' : '/register')}
            rightIcon={<ArrowRight size={16} />}
          >
            {user ? 'Go to dashboard' : 'Create your free account'}
          </Button>
          <Button size="lg" variant="outline" onClick={() => navigate('/courses')}>
            Explore courses
          </Button>
        </div>
      </section>

    </PageContainer>
  );
};

export default Home;
