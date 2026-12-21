import { useEffect, useState } from 'react';
import { BarChart3, Loader2 } from 'lucide-react';
import api from '../../../api';

interface SeriesDay { date: string; counts: Record<string, number>; total: number; }
interface Resp { days: number; kinds: string[]; series: SeriesDay[]; totals: Record<string, number>; }

const LABELS: Record<string, string> = {
  users: 'New Users',
  payments: 'Payments Verified',
  certificates: 'Certificates',
  quizzes: 'Quiz Attempts',
  finalExams: 'Final Exams',
  assignments: 'Assignments',
  projects: 'Projects',
};

const AdminActivityTable = () => {
  const [data, setData] = useState<Resp | null>(null);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(30);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api.get('/analytics/admin/timeseries', { params: { days } })
      .then((res) => { if (!cancelled) setData(res.data); })
      .catch(() => { if (!cancelled) setData(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [days]);

  if (loading) return <div className="flex items-center gap-2 text-xs text-nx-text-muted"><Loader2 size={14} className="animate-spin" /> Loading activity analytics...</div>;
  if (!data) return <div className="text-xs text-amber-400">Could not load activity analytics.</div>;

  const recent = [...data.series].reverse().filter((d) => d.total > 0).slice(0, 14);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-nx-text flex items-center gap-2"><BarChart3 size={16} className="text-cyan-400" /> Activity (last {data.days} days)</h3>
        <div className="flex gap-1.5">
          {[7, 30, 90].map((d) => (
            <button type="button" key={d} onClick={() => setDays(d)} className={`px-2.5 py-1 rounded-lg border text-[12px] font-bold ${days === d ? 'border-cyan-500 text-cyan-300 bg-cyan-500/10' : 'border-nx-border text-nx-text-muted'}`}>{d}d</button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {data.kinds.map((k) => (
          <div key={k} className="p-3 rounded-xl border border-nx-border bg-nx-surface">
            <p className="text-[10px] font-semibold text-nx-text0">{LABELS[k] || k}</p>
            <p className="text-lg font-black text-nx-text">{data.totals[k] ?? 0}</p>
          </div>
        ))}
      </div>

      {recent.length === 0 ? (
        <p className="text-xs text-nx-text0">No activity recorded in this range.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-nx-border">
          <table className="w-full text-left text-xs min-w-[560px]">
            <thead className="bg-nx-surface text-[10px] font-semibold text-nx-text0">
              <tr>
                <th className="px-3 py-2">Date</th>
                {data.kinds.map((k) => <th key={k} className="px-3 py-2 text-right">{LABELS[k] || k}</th>)}
              </tr>
            </thead>
            <tbody>
              {recent.map((d) => (
                <tr key={d.date} className="border-t border-nx-border">
                  <td className="px-3 py-2 font-mono text-nx-text">{d.date}</td>
                  {data.kinds.map((k) => (
                    <td key={k} className="px-3 py-2 text-right text-nx-text-muted">{d.counts[k] || 0}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default AdminActivityTable;
