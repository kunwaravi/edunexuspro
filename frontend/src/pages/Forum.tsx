import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Plus, Search, Pin, Lock, Loader2, Send } from 'lucide-react';
import api from '../api';
import { useUI } from '../context/UIContext';
import PageContainer from '../components/layout/PageContainer';

interface Discussion {
  id: number;
  title: string;
  content: string;
  courseId?: string | null;
  isPinned: boolean;
  isLocked: boolean;
  createdAt: string;
  user?: { id: number; name: string; role: string } | null;
  _count?: { comments: number };
}
interface CourseOption { id: string; title: string; }

const Forum = () => {
  const { addToast } = useUI();
  const [discussions, setDiscussions] = useState<Discussion[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newCourseId, setNewCourseId] = useState('');
  const [creating, setCreating] = useState(false);

  const fetchDiscussions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/forum', { params: { search: search || undefined, page, limit: 10 } });
      setDiscussions(res.data.discussions || []);
      setMeta(res.data.meta || { total: 0, page, limit: 10, totalPages: 1 });
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load forum.');
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => { fetchDiscussions(); }, [fetchDiscussions]);
  useEffect(() => {
    api.get('/courses').then((res) => {
      setCourses(Array.isArray(res.data) ? res.data.map((c: any) => ({ id: c.id, title: c.title })) : []);
    }).catch(() => { /* optional */ });
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const handleCreate = async () => {
    if (!newTitle.trim() || !newContent.trim()) {
      addToast('Title and content are required.', 'warning');
      return;
    }
    setCreating(true);
    try {
      const res = await api.post('/forum', {
        title: newTitle.trim(),
        content: newContent.trim(),
        ...(newCourseId ? { courseId: newCourseId } : {}),
      });
      addToast('Discussion posted.', 'success');
      setShowCreate(false);
      setNewTitle('');
      setNewContent('');
      setNewCourseId('');
      setPage(1);
      fetchDiscussions();
      if (res.data?.id) window.setTimeout(() => { window.location.href = `/forum/${res.data.id}`; }, 150);
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to create discussion.', 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <PageContainer className="py-8 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-2 text-[12px] font-bold text-cyan-400">
            <MessageSquare size={14} /> Community
          </span>
          <h1 className="text-3xl font-extrabold text-nx-text mt-1">Discussion Forum</h1>
          <p className="text-sm text-nx-text-muted mt-1">Ask questions, share solutions and learn together. Free for all learners.</p>
        </div>
        <button type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="px-5 py-2.5 rounded-xl bg-nx-accent hover:bg-nx-accent-strong text-nx-on-accent text-xs font-bold inline-flex items-center gap-2"
        >
          <Plus size={14} /> {showCreate ? 'Close' : 'New Discussion'}
        </button>
      </header>

      {showCreate && (
        <div className="p-5 rounded-2xl border border-nx-border bg-nx-raised space-y-3">
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Discussion title"
            maxLength={200}
            aria-label="Discussion title"
            className="w-full px-3 py-2 rounded-xl bg-nx-bg border border-nx-border text-sm text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-cyan-500"
          />
          <select
            value={newCourseId}
            onChange={(e) => setNewCourseId(e.target.value)}
            aria-label="Optional course"
            className="w-full sm:w-72 px-3 py-2 rounded-xl bg-nx-bg border border-nx-border text-sm text-nx-text focus:outline-none focus:border-cyan-500"
          >
            <option value="">General (no course)</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
          <textarea
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            rows={5}
            maxLength={10000}
            placeholder="Describe your question or topic..."
            aria-label="Discussion content"
            className="w-full px-3 py-2 rounded-xl bg-nx-bg border border-nx-border text-sm text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-cyan-500"
          />
          <div className="flex justify-end">
            <button type="button"
              onClick={handleCreate}
              disabled={creating}
              className="px-5 py-2.5 rounded-xl bg-nx-accent hover:bg-nx-accent-strong disabled:opacity-50 text-slate-950 text-xs font-bold inline-flex items-center gap-2"
            >
              {creating ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Post Discussion
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSearchSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-nx-text0" />
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search discussions..."
            aria-label="Search discussions"
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-nx-bg border border-nx-border text-sm text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-cyan-500"
          />
        </div>
        <button type="submit" className="px-4 py-2.5 rounded-xl border border-nx-border hover:border-cyan-500 text-xs font-bold text-nx-text">
          Search
        </button>
      </form>

      {loading && (
        <div className="flex items-center justify-center py-16 text-nx-text-muted gap-2">
          <Loader2 className="animate-spin" size={18} /> Loading discussions...
        </div>
      )}
      {!loading && error && (
        <div className="p-4 rounded-2xl border border-red-500/30 bg-red-500/5 text-red-300 text-sm">{error}</div>
      )}
      {!loading && !error && discussions.length === 0 && (
        <div className="p-10 rounded-2xl border border-nx-border bg-nx-raised text-center text-sm text-nx-text-muted">
          No discussions found. Start the first one!
        </div>
      )}

      {!loading && !error && discussions.length > 0 && (
        <ul className="space-y-3">
          {discussions.map((d) => (
            <li key={d.id} className="p-5 rounded-2xl border border-nx-border bg-nx-raised hover:border-cyan-500/40 transition">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {d.isPinned && <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[12px] font-semibold"><Pin size={10} /> Pinned</span>}
                    {d.isLocked && <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-nx-raised border border-nx-border text-nx-text-muted text-[12px] font-semibold"><Lock size={10} /> Locked</span>}
                    {d.courseId && <span className="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-[12px] font-semibold">{d.courseId}</span>}
                  </div>
                  <Link to={`/forum/${d.id}`} className="block text-base font-extrabold text-nx-text hover:text-cyan-300 transition mt-1.5">
                    {d.title}
                  </Link>
                  <p className="text-xs text-nx-text-muted mt-1 line-clamp-2">{d.content}</p>
                  <p className="text-[12px] text-nx-text0 mt-2">
                    {d.user?.name || 'Learner'}{d.user?.role === 'ADMIN' ? ' · Staff' : ''} · {new Date(d.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <span className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-nx-text-muted">
                  <MessageSquare size={13} /> {d._count?.comments ?? 0}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {meta.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 rounded-lg border border-nx-border text-xs font-bold text-nx-text disabled:opacity-30">Previous</button>
          <span className="text-xs text-nx-text-muted">Page {meta.page} of {meta.totalPages}</span>
          <button type="button" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 rounded-lg border border-nx-border text-xs font-bold text-nx-text disabled:opacity-30">Next</button>
        </div>
      )}
    </PageContainer>
  );
};

export default Forum;
