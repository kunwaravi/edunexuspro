import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import BackButton from '../components/atoms/BackButton';
import { CheckCircle2, Flag, Lock, Loader2, Pin, Send, Shield, Trash2 } from 'lucide-react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import PageContainer from '../components/layout/PageContainer';

interface ForumCommentView {
  id: number;
  content: string;
  userId: number;
  isStaffAnswer: boolean;
  isHidden: boolean;
  createdAt: string;
  user?: { id: number; name: string; role: string } | null;
}
interface DiscussionView {
  id: number;
  title: string;
  content: string;
  userId: number;
  courseId?: string | null;
  isPinned: boolean;
  isLocked: boolean;
  isHidden: boolean;
  createdAt: string;
  user?: { id: number; name: string; role: string } | null;
  comments: ForumCommentView[];
}

const ForumThread = () => {
  const { postId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToast, confirmDialog } = useUI();
  const [discussion, setDiscussion] = useState<DiscussionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ type: 'post' | 'comment'; id: number } | null>(null);
  const [reportReason, setReportReason] = useState('');

  const isAdmin = user?.role === 'ADMIN';

  const fetchThread = useCallback(async () => {
    if (!postId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/forum/${postId}`);
      setDiscussion(res.data.discussion);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Discussion not found.');
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => { fetchThread(); }, [fetchThread]);

  const handleReply = async () => {
    if (!postId || !reply.trim()) return;
    setSending(true);
    try {
      await api.post(`/forum/${postId}/comment`, { content: reply.trim() });
      setReply('');
      addToast('Reply posted.', 'success');
      await fetchThread();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to post reply.', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleDeletePost = async () => {
    if (!discussion) return;
    const ok = await confirmDialog({ title: 'Delete discussion?', message: 'This will delete the post and all replies.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try {
      await api.delete(`/forum/${discussion.id}`);
      addToast('Discussion deleted.', 'success');
      navigate('/forum');
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to delete.', 'error');
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    const ok = await confirmDialog({ title: 'Delete reply?', message: 'Delete this reply?', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try {
      await api.delete(`/forum/comment/${commentId}`);
      addToast('Reply deleted.', 'success');
      await fetchThread();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to delete reply.', 'error');
    }
  };

  const handleModeratePost = async (data: Record<string, boolean>) => {
    if (!discussion) return;
    try {
      await api.patch(`/forum/${discussion.id}/moderate`, data);
      await fetchThread();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Moderation action failed.', 'error');
    }
  };

  const handleModerateComment = async (commentId: number, data: Record<string, boolean>) => {
    try {
      await api.patch(`/forum/comment/${commentId}/moderate`, data);
      await fetchThread();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Moderation action failed.', 'error');
    }
  };

  const handleReport = async () => {
    if (!reportTarget || !reportReason.trim()) {
      addToast('Please enter a reason.', 'warning');
      return;
    }
    try {
      await api.post('/forum/report', {
        ...(reportTarget.type === 'post' ? { postId: reportTarget.id } : { commentId: reportTarget.id }),
        reason: reportReason.trim(),
      });
      addToast('Report submitted for review.', 'success');
      setReportTarget(null);
      setReportReason('');
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to submit report.', 'error');
    }
  };

  if (loading) return <PageContainer className="py-16 text-center text-nx-text-muted">Loading discussion...</PageContainer>;
  if (error || !discussion) {
    return (
      <PageContainer className="py-16 text-center space-y-3">
        <p className="text-sm text-red-400 font-bold">{error || 'Discussion not found.'}</p>
        <Link to="/forum" className="text-xs font-bold text-cyan-400 underline">Back to forum</Link>
      </PageContainer>
    );
  }

  const reportForm = (type: 'post' | 'comment', id: number) => (
    reportTarget?.type === type && reportTarget.id === id ? (
      <div className="mt-2 flex flex-wrap gap-2 items-center">
        <input aria-label="Reason for report"
          value={reportReason}
          onChange={(e) => setReportReason(e.target.value)}
          placeholder="Reason for report"
          maxLength={500}
          className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg bg-nx-bg border border-nx-border text-xs text-nx-text"
        />
        <button type="button" onClick={handleReport} className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-[12px] font-semibold">Submit Report</button>
        <button type="button" onClick={() => { setReportTarget(null); setReportReason(''); }} className="text-[12px] text-nx-text-muted underline">Cancel</button>
      </div>
    ) : null
  );

  return (
    <PageContainer className="py-8 space-y-6 max-w-4xl">
      <BackButton />

      <article className="p-6 rounded-2xl border border-nx-border bg-nx-raised space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {discussion.isPinned && <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[12px] font-semibold"><Pin size={10} /> Pinned</span>}
          {discussion.isLocked && <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-nx-raised border border-nx-border text-nx-text-muted text-[12px] font-semibold"><Lock size={10} /> Locked</span>}
          {discussion.isHidden && <span className="px-2 py-0.5 rounded bg-red-500/10 border border-red-500/30 text-red-300 text-[12px] font-semibold">Hidden</span>}
          {discussion.courseId && <span className="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-[12px] font-semibold">{discussion.courseId}</span>}
        </div>
        <h1 className="text-2xl font-extrabold text-nx-text">{discussion.title}</h1>
        <p className="text-xs text-nx-text0">
          {discussion.user?.name || 'Learner'}{discussion.user?.role === 'ADMIN' ? ' · Staff' : ''} · {new Date(discussion.createdAt).toLocaleString()}
        </p>
        <p className="text-sm text-nx-text leading-relaxed whitespace-pre-wrap">{discussion.content}</p>

        <div className="flex flex-wrap gap-3 pt-2 border-t border-nx-border text-[12px] font-semibold">
          {(discussion.userId === user?.id || isAdmin) && (
            <button type="button" onClick={handleDeletePost} className="text-red-400 hover:text-red-300 inline-flex items-center gap-1"><Trash2 size={12} /> Delete</button>
          )}
          <button type="button" onClick={() => { setReportTarget({ type: 'post', id: discussion.id }); setReportReason(''); }} className="text-amber-400 hover:text-amber-300 inline-flex items-center gap-1"><Flag size={12} /> Report</button>
          {isAdmin && (
            <>
              <button type="button" onClick={() => handleModeratePost({ isPinned: !discussion.isPinned })} className="text-nx-text hover:text-nx-text">{discussion.isPinned ? 'Unpin' : 'Pin'}</button>
              <button type="button" onClick={() => handleModeratePost({ isLocked: !discussion.isLocked })} className="text-nx-text hover:text-nx-text">{discussion.isLocked ? 'Unlock' : 'Lock'}</button>
              <button type="button" onClick={() => handleModeratePost({ isHidden: !discussion.isHidden })} className="text-amber-300 hover:text-amber-200">{discussion.isHidden ? 'Unhide' : 'Hide'}</button>
            </>
          )}
        </div>
        {reportForm('post', discussion.id)}
      </article>

      <section className="space-y-3">
        <h2 className="text-xs font-extrabold tracking-tight text-nx-text0">{discussion.comments.length} Replies</h2>
        {discussion.comments.length === 0 && (
          <p className="text-xs text-nx-text0">No replies yet. Be the first to help.</p>
        )}
        {discussion.comments.map((c) => (
          <div key={c.id} className={`p-4 rounded-2xl border space-y-2 ${c.isStaffAnswer ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-nx-border bg-nx-raised'} ${c.isHidden ? 'opacity-60' : ''}`}>
            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              <span className="font-bold text-nx-text">{c.user?.name || 'Learner'}</span>
              {(c.isStaffAnswer || c.user?.role === 'ADMIN') && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-semibold"><Shield size={10} /> Staff Answer</span>
              )}
              {c.isHidden && <span className="px-2 py-0.5 rounded bg-red-500/10 border border-red-500/30 text-red-300 font-semibold">Hidden</span>}
              <span className="text-nx-text0">· {new Date(c.createdAt).toLocaleString()}</span>
            </div>
            <p className="text-sm text-nx-text leading-relaxed whitespace-pre-wrap">{c.content}</p>
            <div className="flex flex-wrap gap-3 text-[12px] font-semibold">
              {(c.userId === user?.id || isAdmin) && (
                <button type="button" onClick={() => handleDeleteComment(c.id)} className="text-red-400 hover:text-red-300 inline-flex items-center gap-1"><Trash2 size={12} /> Delete</button>
              )}
              <button type="button" onClick={() => { setReportTarget({ type: 'comment', id: c.id }); setReportReason(''); }} className="text-amber-400 hover:text-amber-300 inline-flex items-center gap-1"><Flag size={12} /> Report</button>
              {isAdmin && (
                <>
                  <button type="button" onClick={() => handleModerateComment(c.id, { isStaffAnswer: !c.isStaffAnswer })} className="text-emerald-300 hover:text-emerald-200 inline-flex items-center gap-1"><CheckCircle2 size={12} /> {c.isStaffAnswer ? 'Unmark Staff' : 'Mark Staff Answer'}</button>
                  <button type="button" onClick={() => handleModerateComment(c.id, { isHidden: !c.isHidden })} className="text-amber-300 hover:text-amber-200">{c.isHidden ? 'Unhide' : 'Hide'}</button>
                </>
              )}
            </div>
            {reportForm('comment', c.id)}
          </div>
        ))}
      </section>

      {discussion.isLocked && !isAdmin ? (
        <div className="p-4 rounded-2xl border border-nx-border bg-nx-raised text-xs text-nx-text-muted flex items-center gap-2">
          <Lock size={14} /> This discussion is locked. New replies are disabled.
        </div>
      ) : (
        <section className="p-4 rounded-2xl border border-nx-border bg-nx-raised space-y-2">
          <label htmlFor="forum-reply" className="text-[12px] font-bold text-nx-text-muted">Post a reply</label>
          <textarea aria-label="Write your answer..."
            id="forum-reply"
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            rows={3}
            maxLength={5000}
            placeholder="Write your answer..."
            className="w-full px-3 py-2 rounded-xl bg-nx-bg border border-nx-border text-sm text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-cyan-500"
          />
          <div className="flex justify-end">
            <button type="button"
              onClick={handleReply}
              disabled={sending || !reply.trim()}
              className="px-5 py-2.5 rounded-xl bg-nx-accent hover:bg-nx-accent-strong disabled:opacity-50 text-slate-950 text-xs font-bold inline-flex items-center gap-2"
            >
              {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Post Reply
            </button>
          </div>
        </section>
      )}
    </PageContainer>
  );
};

export default ForumThread;
