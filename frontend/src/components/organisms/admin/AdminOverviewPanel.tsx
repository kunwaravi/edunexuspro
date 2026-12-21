import { useEffect, useState } from 'react';
import { LayoutDashboard, RefreshCw } from 'lucide-react';
import api from '../../../api';
import LoadingState from '../../atoms/LoadingState';
import AdminAccountPanel from './AdminAccountPanel';

const CARDS: Array<{ key: string; label: string; accent?: string }> = [
  { key: 'users', label: 'Students' },
  { key: 'courses', label: 'Courses' },
  { key: 'publishedCourses', label: 'Published Courses' },
  { key: 'modules', label: 'Modules' },
  { key: 'topics', label: 'Lessons / Topics' },
  { key: 'quizQuestions', label: 'Quiz Questions' },
  { key: 'challenges', label: 'Coding Challenges' },
  { key: 'finalExamQuestions', label: 'Final Exam Questions' },
  { key: 'practiceQuestions', label: 'Practice Questions' },
  { key: 'paymentsPending', label: 'Pending Payments', accent: 'text-amber-400' },
  { key: 'paymentsVerified', label: 'Verified Certificate Payments', accent: 'text-emerald-400' },
  { key: 'certificatesTotal', label: 'Certificates Total' },
  { key: 'certificatesPending', label: 'Certificates Pending Verify', accent: 'text-amber-400' },
  { key: 'assignmentsPending', label: 'Assignments Pending', accent: 'text-amber-400' },
  { key: 'projectsPending', label: 'Projects Pending', accent: 'text-amber-400' },
  { key: 'internshipAppsPending', label: 'Internship Apps Pending', accent: 'text-amber-400' },
  { key: 'forumReportsOpen', label: 'Open Forum Reports', accent: 'text-amber-400' },
  { key: 'couponsActive', label: 'Active Coupons' },
  { key: 'notificationsTotal', label: 'Notifications Sent' },
  { key: 'auditLogsTotal', label: 'Audit Log Entries' },
];

const AdminOverviewPanel = () => {
  const [data, setData] = useState<Record<string, number> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = () => {
    setLoading(true);
    setError(false);
    api.get('/admin/overview')
      .then((res) => setData(res.data))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (loading) return <LoadingState label="Loading overview..." />;
  if (error || !data) {
    return (
      <div className="p-4 rounded-2xl border border-red-500/30 bg-red-500/5 text-sm text-red-300 flex items-center justify-between gap-3">
        <span>Could not load overview stats.</span>
        <button type="button" onClick={load} className="inline-flex items-center gap-1 text-xs font-semibold"><RefreshCw size={13} /> Retry</button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-nx-text flex items-center gap-2"><LayoutDashboard size={18} /> Admin Overview</h2>
          <p className="text-xs text-nx-text-muted">Live platform totals across learning content, payments, certificates and moderation.</p>
        </div>
        <button type="button" onClick={load} className="px-3 py-2 rounded-xl border border-nx-border text-xs font-bold text-nx-text inline-flex items-center gap-1.5"><RefreshCw size={13} /> Refresh</button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {CARDS.map((c) => (
          <div key={c.key} className="p-4 rounded-2xl border border-nx-border bg-nx-surface">
            <p className="text-[10px] font-semibold text-nx-text0">{c.label}</p>
            <p className={`text-2xl font-black mt-1 ${c.accent || 'text-nx-text'}`}>{data[c.key] ?? 0}</p>
          </div>
        ))}
      </div>
      <AdminAccountPanel />
    </div>
  );
};

export default AdminOverviewPanel;
