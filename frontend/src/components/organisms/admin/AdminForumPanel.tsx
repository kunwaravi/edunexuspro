import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag, Pin, Lock, EyeOff, Trash2, Search, MessageSquare } from 'lucide-react';
import api from '../../../api';
import { useUI } from '../../../context/UIContext';
import LoadingState from '../../atoms/LoadingState';
import ErrorState from '../../atoms/ErrorState';
import EmptyState from '../../atoms/EmptyState';

interface AdminPost {
  id: number;
  title: string;
  content: string;
  courseId?: string | null;
  isPinned: boolean;
  isLocked: boolean;
  isHidden: boolean;
  createdAt: string;
  user?: { id: number; name: string; email?: string; role: string } | null;
  _count?: { comments: number; reports: number };
}
interface AdminReport {
  id: number;
  reason: string;
  status: string;
  createdAt: string;
  reporter?: { id: number; name: string; email: string } | null;
  post?: { id: number; title: string; isHidden: boolean } | null;
  comment?: { id: number; content: string; isHidden: boolean; postId: number } | null;
}

const btn = 'px-2.5 py-1.5 rounded-lg border text-[12px] font-semibold transition inline-flex items-center gap-1';

const AdminForumPanel = () => {
  const { addToast, confirmDialog } = useUI();
  const [tab, setTab] = useState<'posts' | 'reports'>('posts');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [posts, setPosts] = useState<AdminPost[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [reportStatus, setReportStatus] = useState('OPEN');

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/forum', { params: { includeHidden: 'true', search: search || undefined, limit: 100 } });
      setPosts(res.data.discussions || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load posts.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/forum/admin/reports', { params: { status: reportStatus } });
      setReports(res.data.reports || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load reports.');
    } finally {
      setLoading(false);
    }
  }, [reportStatus]);

  useEffect(() => {
    if (tab === 'posts') loadPosts(); else loadReports();
  }, [tab, loadPosts, loadReports]);

  const moderatePost = async (post: AdminPost, data: Record<string, boolean>) => {
    try {
      await api.patch(`/forum/${post.id}/moderate`, data);
      await loadPosts();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Action failed.', 'error');
    }
  };

  const deletePost = async (post: AdminPost) => {
    const ok = await confirmDialog({ title: 'Delete discussion?', message: `Delete "${post.title}" and all replies?`, confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try {
      await api.delete(`/forum/${post.id}`);
      addToast('Post deleted.', 'success');
      await loadPosts();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Delete failed.', 'error');
    }
  };

  const moderateComment = async (commentId: number, data: Record<string, boolean>) => {
    try {
      await api.patch(`/forum/comment/${commentId}/moderate`, data);
      await loadReports();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Action failed.', 'error');
    }
  };

  const setReportStatusAction = async (reportId: number, status: 'RESOLVED' | 'DISMISSED' | 'OPEN') => {
    try {
      await api.patch(`/forum/admin/reports/${reportId}`, { status });
      await loadReports();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Action failed.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-nx-text flex items-center gap-2"><MessageSquare size={18} /> Forum Moderation</h2>
          <p className="text-xs text-nx-text-muted">Manage discussions, pin/lock/hide posts, mark staff answers and resolve reports.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setTab('posts')} className={`${btn} ${tab === 'posts' ? 'bg-nx-accent text-nx-on-accent border-cyan-500' : 'border-nx-border text-nx-text'}`}>Posts</button>
          <button type="button" onClick={() => setTab('reports')} className={`${btn} ${tab === 'reports' ? 'bg-nx-accent text-nx-on-accent border-cyan-500' : 'border-nx-border text-nx-text'}`}><Flag size={12} /> Reports</button>
        </div>
      </div>

      {tab === 'posts' && (
        <form onSubmit={(e) => { e.preventDefault(); setSearch(searchInput.trim()); }} className="flex gap-2">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-nx-text0" />
            <input aria-label="Search posts..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search posts..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-nx-bg border border-nx-border text-sm text-nx-text"
            />
          </div>
          <button type="submit" className="px-4 py-2 rounded-xl border border-nx-border text-xs font-bold text-nx-text">Search</button>
        </form>
      )}

      {tab === 'reports' && (
        <div className="flex gap-2">
          {['OPEN', 'RESOLVED', 'DISMISSED'].map((st) => (
            <button type="button" key={st} onClick={() => setReportStatus(st)} className={`${btn} ${reportStatus === st ? 'bg-nx-accent text-nx-on-accent border-cyan-500' : 'border-nx-border text-nx-text'}`}>{st}</button>
          ))}
        </div>
      )}

      {loading ? (
        <LoadingState label="Loading..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => (tab === 'posts' ? loadPosts() : loadReports())} />
      ) : tab === 'posts' ? (
        posts.length === 0 ? (
          <EmptyState title="No posts found" description="Try a different search." />
        ) : (
          <div className="space-y-2">
            {posts.map((p) => (
              <div key={p.id} className={`p-4 rounded-2xl border bg-nx-surface space-y-2 ${p.isHidden ? 'border-red-500/30 opacity-80' : 'border-nx-border'}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/forum/${p.id}`} className="text-sm font-bold text-nx-text hover:text-cyan-300">{p.title}</Link>
                  {p.isPinned && <span className="text-[12px] font-semibold text-amber-400">Pinned</span>}
                  {p.isLocked && <span className="text-[12px] font-semibold text-nx-text-muted">Locked</span>}
                  {p.isHidden && <span className="text-[12px] font-semibold text-red-400">Hidden</span>}
                </div>
                <p className="text-[12px] text-nx-text0">
                  by {p.user?.name || 'Learner'} · {new Date(p.createdAt).toLocaleDateString()} · {p._count?.comments ?? 0} replies · {p._count?.reports ?? 0} reports
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => moderatePost(p, { isPinned: !p.isPinned })} className={`${btn} border-nx-border text-nx-text`}><Pin size={11} /> {p.isPinned ? 'Unpin' : 'Pin'}</button>
                  <button type="button" onClick={() => moderatePost(p, { isLocked: !p.isLocked })} className={`${btn} border-nx-border text-nx-text`}><Lock size={11} /> {p.isLocked ? 'Unlock' : 'Lock'}</button>
                  <button type="button" onClick={() => moderatePost(p, { isHidden: !p.isHidden })} className={`${btn} border-amber-500/30 text-amber-300`}><EyeOff size={11} /> {p.isHidden ? 'Unhide' : 'Hide'}</button>
                  <button type="button" onClick={() => deletePost(p)} className={`${btn} border-red-500/30 text-red-400`}><Trash2 size={11} /> Delete</button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : reports.length === 0 ? (
        <EmptyState title={`No ${reportStatus.toLowerCase()} reports`} description="Reports submitted by learners appear here." />
      ) : (
        <div className="space-y-2">
          {reports.map((r) => (
            <div key={r.id} className="p-4 rounded-2xl border border-nx-border bg-nx-surface space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-amber-400">Report #{r.id} · {r.status}</span>
                <span className="text-[12px] text-nx-text0">{new Date(r.createdAt).toLocaleString()}</span>
              </div>
              <p className="text-xs text-nx-text"><span className="font-bold">Reason:</span> {r.reason}</p>
              <p className="text-[12px] text-nx-text0">Reported by {r.reporter?.name} ({r.reporter?.email})</p>
              {r.post && (
                <p className="text-xs text-nx-text-muted">Post: <Link to={`/forum/${r.post.id}`} className="text-cyan-400 underline">{r.post.title}</Link>{r.post.isHidden ? ' (hidden)' : ''}</p>
              )}
              {r.comment && (
                <p className="text-xs text-nx-text-muted">Comment on <Link to={`/forum/${r.comment.postId}`} className="text-cyan-400 underline">post #{r.comment.postId}</Link>: “{r.comment.content.slice(0, 120)}”{r.comment.isHidden ? ' (hidden)' : ''}</p>
              )}
              <div className="flex flex-wrap gap-1.5">
                {r.status === 'OPEN' && (
                  <>
                    <button type="button" onClick={() => setReportStatusAction(r.id, 'RESOLVED')} className={`${btn} border-emerald-500/30 text-emerald-300`}>Resolve</button>
                    <button type="button" onClick={() => setReportStatusAction(r.id, 'DISMISSED')} className={`${btn} border-nx-border text-nx-text`}>Dismiss</button>
                  </>
                )}
                {r.comment && (
                  <button type="button" onClick={() => moderateComment(r.comment!.id, { isHidden: !r.comment!.isHidden })} className={`${btn} border-amber-500/30 text-amber-300`}><EyeOff size={11} /> {r.comment.isHidden ? 'Unhide Comment' : 'Hide Comment'}</button>
                )}
                {r.post && (
                  <button type="button" onClick={async () => { await api.patch(`/forum/${r.post!.id}/moderate`, { isHidden: !r.post!.isHidden }); await loadReports(); }} className={`${btn} border-amber-500/30 text-amber-300`}><EyeOff size={11} /> {r.post.isHidden ? 'Unhide Post' : 'Hide Post'}</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminForumPanel;
