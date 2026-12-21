import React, { useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search, SearchX, X, SlidersHorizontal } from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import CourseCard from '../components/molecules/CourseCard';
import Skeleton from '../components/atoms/Skeleton';
import EmptyState from '../components/atoms/EmptyState';
import ErrorState from '../components/atoms/ErrorState';
import { useCourses } from '../hooks/useCourses';
import { coursesConfig } from '../config/courses';

/**
 * CoursesPage — public catalog (P6-006 fCC-style redesign).
 * The whole catalog is fetched once (`GET /api/courses`) and all filtering
 * (category · search · level · certificate) happens client-side so results
 * update instantly. Category syncs to the URL (`?category=<slug>`).
 */
const CoursesPage = () => {
  const { data: courses, categories, loading, error, refetch } = useCourses('all');
  const navigate = useNavigate();

  // ── Category state lives in the URL (deep-linkable from navbar dropdowns) ──
  const [searchParams, setSearchParams] = useSearchParams();
  const activeCategory = searchParams.get('category') || 'all';
  const setCategory = (slug: string) => {
    if (slug === 'all') setSearchParams({});
    else setSearchParams({ category: slug });
  };

  const [search, setSearch] = useState('');
  const [level, setLevel] = useState('all');
  const [certOnly, setCertOnly] = useState(false);

  const q = search.trim().toLowerCase();

  const availableLevels = useMemo(() => {
    const levels = new Set<string>();
    (courses || []).forEach((c: any) => {
      const value = (c.difficulty || '').trim().toLowerCase();
      if (value) levels.add(value);
    });
    return Array.from(levels).sort();
  }, [courses]);

  const showLevelFilter = availableLevels.length > 0;

  const filtered = useMemo(() => {
    const list = courses || [];
    return list.filter((c: any) => {
      if (activeCategory !== 'all' && c.category?.slug !== activeCategory) return false;
      if (level !== 'all' && (c.difficulty || '').trim().toLowerCase() !== level) return false;
      if (certOnly && !c.certificateAvailable) return false;
      if (q) {
        const hay = [c.title, c.description, c.shortDescription, c.category?.name, c.difficulty, c.duration, ...(c.tags || [])]
          .filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [courses, activeCategory, level, certOnly, q]);

  const hasActiveFilters = q !== '' || activeCategory !== 'all' || level !== 'all' || certOnly;

  const clearAll = () => {
    setSearch('');
    setLevel('all');
    setCertOnly(false);
    setSearchParams({});
  };

  const chipClass = (active: boolean) =>
    `shrink-0 px-4 py-2 rounded-nx-control border text-xs font-semibold transition-colors cursor-pointer ${
      active
        ? 'bg-nx-accent border-nx-accent text-nx-on-accent'
        : 'border-nx-border bg-nx-surface text-nx-text-muted hover:border-nx-primary/60 hover:text-nx-text'
    }`;

  const smallChipClass = (active: boolean) =>
    `shrink-0 px-3 py-1.5 rounded-nx-control border text-xs font-medium transition-colors cursor-pointer ${
      active
        ? 'bg-nx-accent/15 border-nx-primary/60 text-nx-primary'
        : 'border-nx-border bg-nx-surface text-nx-text-muted hover:border-nx-border-strong hover:text-nx-text'
    }`;

  return (
    <PageContainer maxWidth="max-w-7xl" className="space-y-8 py-8">
      {/* Header */}
      <div className="text-center space-y-2 max-w-2xl mx-auto">
        <span className="text-xs font-semibold uppercase tracking-[0.18em] text-nx-primary">
          Free curriculum
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-nx-text">
          Browse our free courses
        </h1>
        <p className="text-nx-text-muted text-sm sm:text-base leading-relaxed">
          Search, filter and compare tracks — every lesson, quiz and lab is free. Start learning in minutes.
        </p>
      </div>

      {/* Search bar */}
      <div className="max-w-2xl mx-auto">
        <label htmlFor="course-search" className="sr-only">Search courses</label>
        <div className="relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-nx-text-subtle" />
          <input aria-label="Search courses… e.g. Excel, Python, Embedded"
            id="course-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search courses… e.g. Excel, Python, Embedded"
            autoComplete="off"
            className="w-full pl-11 pr-10 py-3.5 rounded-nx-card bg-nx-surface border border-nx-border text-sm text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-nx-signal focus:ring-2 focus:ring-nx-signal/30 transition-colors"
          />
          {q && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-nx-control text-nx-text-subtle hover:text-nx-text hover:bg-nx-raised transition-colors"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Category chips */}
      {categories.length > 1 && (
        <div className="flex lg:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 lg:mx-0 lg:px-0 lg:justify-center">
          {categories.map((cat: any) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setCategory(cat.slug)}
              className={chipClass(activeCategory === cat.slug)}
              aria-pressed={activeCategory === cat.slug}
            >
              {cat.name}
            </button>
          ))}
        </div>
      )}

      {/* Secondary filters */}
      <div className="flex lg:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 lg:mx-0 lg:px-0 lg:justify-center">
        <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-nx-text-subtle shrink-0">
          <SlidersHorizontal size={13} /> Filters
        </span>
        {showLevelFilter && (
          <>
            {[
              { value: 'all', label: 'All Levels' },
              ...availableLevels.map((value) => ({
                value,
                label: value.charAt(0).toUpperCase() + value.slice(1),
              })),
            ].map((l) => (
              <button key={l.value} type="button" onClick={() => setLevel(l.value)} className={smallChipClass(level === l.value)} aria-pressed={level === l.value}>
                {l.label}
              </button>
            ))}
            <span className="w-px h-5 bg-nx-border shrink-0" aria-hidden="true" />
          </>
        )}
        <button type="button" onClick={() => setCertOnly((v) => !v)} className={smallChipClass(certOnly)} aria-pressed={certOnly}>
          {certOnly ? '✓ ' : ''}Certificate available
        </button>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearAll}
            className="shrink-0 px-3 py-1.5 rounded-nx-control text-xs font-medium text-nx-signal hover:text-nx-primary transition-colors"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Result count */}
      {!loading && !error && (
        <p className="text-center text-sm text-nx-text-muted">
          Showing <span className="text-nx-primary font-bold">{filtered.length}</span> of {courses?.length || 0} courses
        </p>
      )}

      {/* States: loading skeletons → error → empty → grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-nx-card border border-nx-border bg-nx-surface overflow-hidden">
              <Skeleton className="h-36 w-full rounded-none" />
              <div className="p-5 space-y-3">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5" />
                <div className="flex gap-2 pt-2">
                  <Skeleton className="h-5 w-16" />
                  <Skeleton className="h-5 w-20" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Unable to load courses"
          message="Courses are temporarily unavailable. This is not an empty catalog — please try again."
          onRetry={() => refetch()}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No courses found"
          description={
            q
              ? `Nothing matches "${search}". Try a different keyword or clear your filters.`
              : 'No courses in this category yet. Nothing matches these filters — try clearing them.'
          }
          action={{ label: 'Clear search & filters', onClick: clearAll }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <h2 className="sr-only">Course catalog results</h2>
          {filtered.map((c: any) => {
            const conf = coursesConfig.find((x) => x.id === c.id);
            return (
              <CourseCard
                key={c.id}
                type="catalog"
                id={c.id}
                slug={c.slug}
                title={c.title}
                desc={c.description || c.shortDescription || 'Free, structured course with lessons, quizzes and coding practice.'}
                icon={conf?.icon}
                color={conf?.colorDark}
                difficulty={c.difficulty}
                categoryName={c.category?.name}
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
            );
          })}
        </div>
      )}
    </PageContainer>
  );
};

export default CoursesPage;
