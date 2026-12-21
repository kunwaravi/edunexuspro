import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import BackButton from '../components/atoms/BackButton';
import { ArrowRight, BookMarked, Loader2, AlertCircle, Layers } from 'lucide-react';
import api from '../api';
import PageContainer from '../components/layout/PageContainer';

interface PathCourseLink {
  order: number;
  course: {
    id: string;
    slug?: string | null;
    title: string;
    shortDescription?: string | null;
    difficulty?: string | null;
    duration?: string | null;
    moduleCount?: number;
  };
}

interface LearningPath {
  id: number;
  slug: string;
  title: string;
  description: string;
  level?: string | null;
  duration?: string | null;
  courses: PathCourseLink[];
}

const LearningPaths = () => {
  const [paths, setPaths] = useState<LearningPath[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get('/learning-paths')
      .then((res) => {
        if (!cancelled) setPaths(Array.isArray(res.data) ? res.data : []);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.response?.data?.message || 'Could not load learning paths.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <PageContainer className="py-10 space-y-8">
      <BackButton />
      <header className="space-y-2">
        <span className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-nx-signal">
          <BookMarked size={14} /> Structured tracks
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-nx-text">Learning Paths</h1>
        <p className="text-sm text-nx-text-muted max-w-2xl">
          Follow a recommended order of free courses — from fundamentals to job-ready skills. Every path is free to learn.
        </p>
      </header>

      {loading && (
        <div className="flex items-center justify-center py-20 text-nx-text-muted gap-2">
          <Loader2 className="animate-spin" size={18} /> Loading learning paths...
        </div>
      )}

      {!loading && error && (
        <div className="p-5 rounded-2xl border border-nx-danger/30 bg-nx-danger/10 text-nx-danger flex items-center gap-2">
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {!loading && !error && paths.length === 0 && (
        <div className="p-8 rounded-2xl border border-nx-border bg-nx-surface text-center text-nx-text-muted">
          Learning paths are coming soon.
        </div>
      )}

      {!loading && !error && paths.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {paths.map((path) => (
            <Link
              key={path.id}
              to={`/paths/${path.slug}`}
              className="group p-6 rounded-2xl border border-nx-border bg-nx-surface hover:border-nx-accent/60 transition flex flex-col gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-extrabold text-nx-text group-hover:text-nx-primary transition">{path.title}</h2>
                <span className="text-[12px] font-semibold text-nx-text-subtle whitespace-nowrap">
                  {path.courses.length} {path.courses.length === 1 ? 'course' : 'courses'}
                </span>
              </div>
              <p className="text-xs text-nx-text-muted leading-relaxed flex-1">{path.description}</p>
              <div className="flex flex-wrap gap-2 text-[12px] font-semibold text-nx-text-subtle">
                {path.level && <span className="px-2 py-0.5 rounded bg-nx-raised border border-nx-border">{path.level}</span>}
                {path.duration && <span className="px-2 py-0.5 rounded bg-nx-raised border border-nx-border">{path.duration}</span>}
                <span className="inline-flex items-center gap-1 text-nx-success"><Layers size={12} /> Free</span>
              </div>
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-nx-signal">
                Explore Path <ArrowRight size={13} />
              </span>
            </Link>
          ))}
        </div>
      )}
    </PageContainer>
  );
};

export default LearningPaths;
