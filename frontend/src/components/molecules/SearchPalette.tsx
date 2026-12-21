import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Code2, FileQuestion, MessageSquare, Search, X } from 'lucide-react';
import api from '../../api';

interface SearchResults {
  query: string;
  courses: Array<{ id: string; slug?: string | null; title: string; shortDescription?: string | null; category?: string | null }>;
  paths: Array<{ id: number; slug: string; title: string; description: string }>;
  topics: Array<{ id: number; title: string; week?: number; courseId?: string; courseSlug?: string | null; courseTitle?: string }>;
  challenges: Array<{ id: number; title: string; challengeType: string; courseId: string; courseTitle?: string }>;
  forum: Array<{ id: number; title: string }>;
}

interface FlatResult {
  key: string;
  group: string;
  title: string;
  subtitle: string;
  link: string;
}

const SearchPalette = () => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const openPalette = useCallback(() => {
    setOpen(true);
    setQuery('');
    setResults(null);
    setActiveIndex(0);
  }, []);

  // Global Cmd/Ctrl+K shortcut + Escape close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(true);
        setQuery('');
        setResults(null);
        setActiveIndex(0);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Debounced search request
  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (q.length < 2) {
      setResults(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = window.setTimeout(() => {
      api.get('/search', { params: { q } })
        .then((res) => {
          setResults(res.data);
          setActiveIndex(0);
        })
        .catch(() => setResults(null))
        .finally(() => setLoading(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, open]);

  const flatResults = useMemo<FlatResult[]>(() => {
    if (!results) return [];
    const out: FlatResult[] = [];
    results.courses.forEach((c) => out.push({
      key: `course-${c.id}`,
      group: 'Courses',
      title: c.title,
      subtitle: c.category || c.shortDescription || 'Course',
      link: `/course/${encodeURIComponent(c.slug || c.id)}`,
    }));
    results.paths.forEach((p) => out.push({
      key: `path-${p.id}`,
      group: 'Learning Paths',
      title: p.title,
      subtitle: p.description?.slice(0, 80) || 'Learning path',
      link: `/paths/${encodeURIComponent(p.slug)}`,
    }));
    results.topics.forEach((t) => out.push({
      key: `topic-${t.id}`,
      group: 'Lessons',
      title: t.title,
      subtitle: `${t.courseTitle || t.courseId || 'Course'}${t.week ? ` · Week ${t.week}` : ''}`,
      link: `/course/${encodeURIComponent(t.courseSlug || t.courseId || '')}`,
    }));
    results.challenges.forEach((c) => out.push({
      key: `challenge-${c.id}`,
      group: 'Challenges',
      title: c.title,
      subtitle: `${c.challengeType} · ${c.courseTitle || c.courseId}`,
      link: `/challenges/${c.id}`,
    }));
    results.forum.forEach((f) => out.push({
      key: `forum-${f.id}`,
      group: 'Forum',
      title: f.title,
      subtitle: 'Discussion',
      link: `/forum/${f.id}`,
    }));
    return out;
  }, [results]);

  const goTo = useCallback((item: FlatResult) => {
    setOpen(false);
    navigate(item.link);
  }, [navigate]);

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, Math.max(flatResults.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && flatResults[activeIndex]) {
      e.preventDefault();
      goTo(flatResults[activeIndex]);
    }
  };

  const groupIcon = (group: string) => {
    if (group === 'Courses' || group === 'Learning Paths') return <BookOpen size={14} className="text-cyan-400" />;
    if (group === 'Challenges') return <Code2 size={14} className="text-emerald-400" />;
    if (group === 'Forum') return <MessageSquare size={14} className="text-amber-400" />;
    return <FileQuestion size={14} className="text-purple-400" />;
  };

  return (
    <>
      <button type="button"
        onClick={openPalette}
        className="p-2 bg-nx-raised border border-nx-border hover:bg-slate-200 dark:hover:bg-nx-raised text-nx-text-muted hover:text-slate-900 dark:hover:text-nx-text rounded-lg transition-all active:scale-95"
        title="Search (Ctrl/Cmd+K)"
        aria-label="Open search"
      >
        <Search size={16} />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm p-4 pt-20 sm:pt-24 flex items-start justify-center"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Global search"
            className="w-full max-w-2xl bg-white dark:bg-nx-bg border border-nx-border rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-2 px-4 py-3 border-b border-nx-border">
              <Search size={16} className="text-nx-text-muted shrink-0" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="Search courses, paths, lessons, challenges, forum... (Ctrl/Cmd+K)"
                aria-label="Search query"
                className="flex-1 bg-transparent text-sm text-nx-text placeholder:text-nx-text-subtle focus:outline-none"
              />
              <button type="button" onClick={() => setOpen(false)} aria-label="Close search" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-nx-raised text-nx-text-muted">
                <X size={15} />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-2">
              {query.trim().length < 2 && (
                <p className="p-4 text-xs text-nx-text0">Type at least 2 characters to search across EduNexus.</p>
              )}
              {query.trim().length >= 2 && loading && (
                <p className="p-4 text-xs text-nx-text0">Searching...</p>
              )}
              {query.trim().length >= 2 && !loading && results && flatResults.length === 0 && (
                <p className="p-4 text-xs text-nx-text0">No results for “{results.query}”.</p>
              )}
              {!loading && flatResults.length > 0 && (
                <ul role="listbox" aria-label="Search results">
                  {flatResults.map((item, idx) => {
                    const showGroup = idx === 0 || flatResults[idx - 1].group !== item.group;
                    return (
                      <li key={item.key}>
                        {showGroup && (
                          <p className="px-3 pt-3 pb-1 text-[10px] font-bold text-nx-text0">{item.group}</p>
                        )}
                        <button type="button"
                          role="option"
                          aria-selected={idx === activeIndex}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => goTo(item)}
                          className={`w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl transition ${
                            idx === activeIndex ? 'bg-cyan-500/10 border border-cyan-500/30' : 'border border-transparent hover:bg-slate-100 dark:hover:bg-nx-surface'
                          }`}
                        >
                          <span className="shrink-0">{groupIcon(item.group)}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-bold text-nx-text truncate">{item.title}</span>
                            <span className="block text-[12px] text-nx-text0 truncate">{item.subtitle}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            <div className="px-4 py-2 border-t border-nx-border text-[10px] font-semibold text-nx-text-muted flex justify-between">
              <span>↑ ↓ navigate · Enter open</span>
              <span>Esc close</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default SearchPalette;
