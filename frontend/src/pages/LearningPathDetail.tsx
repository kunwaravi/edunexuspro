import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import BackButton from '../components/atoms/BackButton';
import { ArrowRight, BookOpen, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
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

const LearningPathDetail = () => {
  const { slug } = useParams();
  const [path, setPath] = useState<LearningPath | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!slug) return;
    setLoading(true);
    setError(null);
    api
      .get(`/learning-paths/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (!cancelled) setPath(res.data);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.response?.data?.message || 'Learning path not found.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  return (
    <PageContainer className="py-10 space-y-8">
      <BackButton />

      {loading && (
        <div className="flex items-center justify-center py-20 text-nx-text-muted gap-2">
          <Loader2 className="animate-spin" size={18} /> Loading path...
        </div>
      )}

      {!loading && error && (
        <div className="p-5 rounded-2xl border border-nx-danger/30 bg-nx-danger/10 text-nx-danger flex items-center gap-2">
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {!loading && !error && path && (
        <>
          <header className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-nx-text">{path.title}</h1>
            <p className="text-sm text-nx-text-muted max-w-3xl leading-relaxed">{path.description}</p>
            <div className="flex flex-wrap gap-2 text-[12px] font-semibold text-nx-text-muted">
              {path.level && <span className="px-2 py-1 rounded bg-nx-raised border border-nx-border">{path.level}</span>}
              {path.duration && <span className="px-2 py-1 rounded bg-nx-raised border border-nx-border">{path.duration}</span>}
              <span className="px-2 py-1 rounded bg-emerald-500/10 border border-emerald-500/20 text-nx-success">Free to learn</span>
            </div>
          </header>

          <section className="space-y-3">
            <h2 className="text-xs font-extrabold tracking-tight text-nx-text-subtle">Recommended course order</h2>
            {path.courses.length === 0 ? (
              <div className="p-8 rounded-2xl border border-nx-border bg-nx-surface text-center text-nx-text-muted">
                Courses for this path are coming soon.
              </div>
            ) : (
              <ol className="space-y-3">
                {path.courses.map((link, idx) => {
                  const course = link.course;
                  const courseTarget = course.slug || course.id;
                  return (
                    <li key={course.id}>
                      <Link
                        to={`/course/${encodeURIComponent(courseTarget)}`}
                        className="group flex flex-col sm:flex-row sm:items-center gap-4 p-5 rounded-2xl border border-nx-border bg-nx-surface hover:border-nx-accent/60 transition"
                      >
                        <span className="w-9 h-9 shrink-0 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-nx-primary flex items-center justify-center text-xs font-black">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="flex-1 min-w-0">
                          <h3 className="text-sm font-extrabold text-nx-text group-hover:text-nx-primary transition">{course.title}</h3>
                          {course.shortDescription && (
                            <p className="text-xs text-nx-text-muted mt-1">{course.shortDescription}</p>
                          )}
                          <div className="flex flex-wrap gap-3 mt-2 text-[12px] font-semibold text-nx-text-subtle">
                            <span className="inline-flex items-center gap-1"><BookOpen size={12} /> {course.moduleCount ?? 0} modules</span>
                            {course.difficulty && <span>{course.difficulty}</span>}
                            {course.duration && <span>{course.duration}</span>}
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-sm font-semibold text-nx-signal whitespace-nowrap">
                          <CheckCircle2 size={13} /> Start learning <ArrowRight size={13} />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </>
      )}
    </PageContainer>
  );
};

export default LearningPathDetail;
