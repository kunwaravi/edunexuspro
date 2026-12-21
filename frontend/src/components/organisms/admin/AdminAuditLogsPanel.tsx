import { useCallback, useEffect, useState } from 'react';
import { ScrollText, Search } from 'lucide-react';
import api from '../../../api';
import LoadingState from '../../atoms/LoadingState';
import EmptyState from '../../atoms/EmptyState';

interface AuditLog {
  id: number; adminId: number; action: string; targetType?: string | null; targetId?: string | null;
  metadata?: any; ip?: string | null; userAgent?: string | null; createdAt: string;
}

const AdminAuditLogsPanel = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [actionInput, setActionInput] = useState('');
  const [action, setAction] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/audit-logs', { params: { page, limit: 30, action: action || undefined } });
      setLogs(res.data.logs || []);
      setMeta(res.data.meta || { total: 0, page, totalPages: 1 });
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [page, action]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-extrabold text-nx-text flex items-center gap-2"><ScrollText size={18} /> Audit Logs</h2>
        <p className="text-xs text-nx-text-muted">
          Every mutating admin action is recorded with timestamp, admin id, IP and device. With a single shared admin account the log cannot prove which colleague performed an action.
        </p>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); setPage(1); setAction(actionInput.trim()); }} className="flex gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-nx-text0" />
          <input aria-label="Filter by action (e.g. POST /api/payments)" value={actionInput} onChange={(e) => setActionInput(e.target.value)} placeholder="Filter by action (e.g. POST /api/payments)" className="w-full pl-8 pr-3 py-2 rounded-xl bg-nx-bg border border-nx-border text-sm text-nx-text" />
        </div>
        <button type="submit" className="px-4 py-2 rounded-xl border border-nx-border text-xs font-bold text-nx-text">Filter</button>
      </form>

      {loading ? (
        <LoadingState label="Loading audit logs..." />
      ) : logs.length === 0 ? (
        <EmptyState title="No audit log entries" description="Admin actions will appear here." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-nx-border">
          <table className="w-full text-left text-xs min-w-[760px]">
            <thead className="bg-nx-surface text-[10px] font-semibold text-nx-text0">
              <tr>
                <th className="px-4 py-2.5">Time</th>
                <th className="px-4 py-2.5">Admin</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Target</th>
                <th className="px-4 py-2.5">IP / Device</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-t border-nx-border">
                  <td className="px-4 py-2.5 font-mono text-nx-text-muted whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-2.5 text-nx-text">#{l.adminId}</td>
                  <td className="px-4 py-2.5 font-mono text-cyan-300">{l.action}</td>
                  <td className="px-4 py-2.5 text-nx-text-muted">{l.targetType || '—'}{l.targetId ? ` / ${l.targetId}` : ''}</td>
                  <td className="px-4 py-2.5 text-nx-text0 max-w-[220px] truncate" title={`${l.ip || ''} ${l.userAgent || ''}`}>{l.ip || '—'}</td>
                  <td className="px-4 py-2.5 text-nx-text-muted">{l.metadata?.statusCode ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {meta.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 rounded-lg border border-nx-border text-xs text-nx-text disabled:opacity-30">Previous</button>
          <span className="text-xs text-nx-text-muted">Page {meta.page} of {meta.totalPages} · {meta.total} entries</span>
          <button type="button" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 rounded-lg border border-nx-border text-xs text-nx-text disabled:opacity-30">Next</button>
        </div>
      )}
    </div>
  );
};

export default AdminAuditLogsPanel;
