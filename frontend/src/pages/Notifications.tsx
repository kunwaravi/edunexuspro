import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, CheckCheck, Loader2, Trash2 } from 'lucide-react';
import api from '../api';
import { useUI } from '../context/UIContext';
import PageContainer from '../components/layout/PageContainer';

interface NotificationItem {
  id: number;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  readAt?: string | null;
  createdAt: string;
}

const Notifications = () => {
  const { addToast } = useUI();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [unread, setUnread] = useState(0);
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications', { params: { page, limit: 20, unread: unreadOnly ? 'true' : undefined } });
      setItems(res.data.notifications || []);
      setMeta(res.data.meta || { total: 0, page, limit: 20, totalPages: 1 });
      setUnread(res.data.unreadCount || 0);
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to load notifications.', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, unreadOnly, addToast]);

  useEffect(() => { load(); }, [load]);

  const handleRead = async (n: NotificationItem) => {
    if (n.readAt) return;
    try {
      await api.post(`/notifications/${n.id}/read`);
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)));
      setUnread((u) => Math.max(0, u - 1));
    } catch { /* non-critical */ }
  };

  const handleReadAll = async () => {
    try {
      await api.post('/notifications/read-all');
      addToast('All notifications marked read.', 'success');
      await load();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to mark all read.', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/notifications/${id}`);
      await load();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to delete notification.', 'error');
    }
  };

  return (
    <PageContainer className="py-8 space-y-5 max-w-3xl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-2 text-[12px] font-bold text-cyan-400">
            <Bell size={14} /> Activity
          </span>
          <h1 className="text-3xl font-extrabold text-nx-text mt-1">Notifications</h1>
          <p className="text-sm text-nx-text-muted">{unread} unread</p>
        </div>
        <div className="flex gap-2">
          <button type="button"
            onClick={() => { setUnreadOnly((v) => !v); setPage(1); }}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold ${unreadOnly ? 'border-cyan-500 text-cyan-300 bg-cyan-500/10' : 'border-nx-border text-nx-text'}`}
          >
            {unreadOnly ? 'Showing unread' : 'Unread only'}
          </button>
          {unread > 0 && (
            <button type="button" onClick={handleReadAll} className="px-3 py-2 rounded-xl bg-nx-accent text-nx-on-accent text-xs font-semibold inline-flex items-center gap-1.5">
              <CheckCheck size={13} /> Mark all read
            </button>
          )}
        </div>
      </header>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-nx-text-muted gap-2">
          <Loader2 className="animate-spin" size={18} /> Loading notifications...
        </div>
      ) : items.length === 0 ? (
        <div className="p-10 rounded-2xl border border-nx-border bg-nx-raised text-center text-sm text-nx-text-muted">
          No notifications yet.
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id} className={`p-4 rounded-2xl border ${!n.readAt ? 'border-cyan-500/30 bg-cyan-500/5' : 'border-nx-border bg-nx-raised'}`}>
              <div className="flex items-start gap-3">
                {!n.readAt && <span className="w-2 h-2 rounded-full bg-cyan-500 mt-2 shrink-0" />}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold text-nx-text">{n.title}</p>
                  <p className="text-xs text-nx-text mt-1 leading-relaxed whitespace-pre-wrap">{n.message}</p>
                  <div className="flex flex-wrap items-center gap-3 mt-2">
                    <span className="text-[12px] text-nx-text0">{new Date(n.createdAt).toLocaleString()}</span>
                    {n.link && (
                      <Link to={n.link} onClick={() => handleRead(n)} className="text-[12px] font-bold text-cyan-400 hover:underline">
                        Open
                      </Link>
                    )}
                  </div>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  {!n.readAt && (
                    <button type="button" onClick={() => handleRead(n)} className="p-1.5 rounded-lg border border-nx-border text-nx-text hover:border-cyan-500" aria-label="Mark read">
                      <Check size={13} />
                    </button>
                  )}
                  <button type="button" onClick={() => handleDelete(n.id)} className="p-1.5 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10" aria-label="Delete notification">
                    <Trash2 size={13} />
                  </button>
                </div>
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

export default Notifications;
