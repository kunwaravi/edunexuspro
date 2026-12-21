import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import api from '../../api';

interface NotificationItem {
  id: number;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  readAt?: string | null;
  createdAt: string;
}

const NotificationBell = () => {
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const fetchCount = useCallback(async () => {
    try {
      const res = await api.get('/notifications/unread-count');
      setUnread(Number(res.data?.count) || 0);
    } catch {
      /* non-critical */
    }
  }, []);

  const fetchRecent = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications', { params: { limit: 8 } });
      setItems(Array.isArray(res.data?.notifications) ? res.data.notifications : []);
      if (typeof res.data?.unreadCount === 'number') setUnread(res.data.unreadCount);
    } catch {
      /* non-critical */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCount();
    const timer = setInterval(fetchCount, 60_000);
    return () => clearInterval(timer);
  }, [fetchCount]);

  useEffect(() => {
    if (!open) return;
    fetchRecent();
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, fetchRecent]);

  const handleOpenItem = async (n: NotificationItem) => {
    if (!n.readAt) {
      try {
        await api.post(`/notifications/${n.id}/read`);
        setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)));
        setUnread((u) => Math.max(0, u - 1));
      } catch { /* non-critical */ }
    }
    setOpen(false);
    if (n.link) navigate(n.link);
  };

  const handleMarkAll = async () => {
    try {
      await api.post('/notifications/read-all');
      setItems((prev) => prev.map((x) => ({ ...x, readAt: x.readAt || new Date().toISOString() })));
      setUnread(0);
    } catch { /* non-critical */ }
  };

  return (
    <div className="relative" ref={rootRef}>
      <button type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative p-2 bg-nx-raised border border-nx-border hover:bg-slate-200 dark:hover:bg-nx-raised text-nx-text-muted hover:text-slate-900 dark:hover:text-nx-text rounded-lg transition-all active:scale-95"
        title="Notifications"
        aria-label={`Notifications${unread > 0 ? ` (${unread} unread)` : ''}`}
        aria-expanded={open}
      >
        <Bell size={16} />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-nx-text text-[10px] font-black flex items-center justify-center">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white dark:bg-nx-bg border border-nx-border rounded-xl shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2.5 border-b border-nx-border">
            <span className="text-xs font-bold text-nx-text-muted">Notifications</span>
            {unread > 0 && (
              <button type="button" onClick={handleMarkAll} className="text-[12px] font-bold text-nx-signal inline-flex items-center gap-1">
                <CheckCheck size={12} /> Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-nx-border">
            {loading && <p className="p-4 text-xs text-nx-text0">Loading...</p>}
            {!loading && items.length === 0 && <p className="p-4 text-xs text-nx-text0">No notifications yet.</p>}
            {!loading && items.map((n) => (
              <button type="button"
                key={n.id}
                onClick={() => handleOpenItem(n)}
                className={`w-full text-left p-3 hover:bg-slate-50 dark:hover:bg-nx-surface transition ${!n.readAt ? 'bg-cyan-50/60 dark:bg-cyan-500/5' : ''}`}
              >
                <div className="flex items-start gap-2">
                  {!n.readAt && <span className="w-2 h-2 rounded-full bg-cyan-500 mt-1.5 shrink-0" />}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-nx-text">{n.title}</p>
                    <p className="text-[12px] text-nx-text-muted line-clamp-2">{n.message}</p>
                    <p className="text-[10px] text-nx-text-muted mt-0.5">{new Date(n.createdAt).toLocaleString()}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
          <button type="button"
            onClick={() => { setOpen(false); navigate('/notifications'); }}
            className="w-full py-2.5 text-center text-[12px] font-bold text-nx-signal border-t border-nx-border hover:bg-slate-50 dark:hover:bg-nx-surface"
          >
            View all notifications
          </button>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
