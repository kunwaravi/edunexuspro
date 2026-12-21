import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Award, Flame, Star, TrendingUp } from 'lucide-react';
import api from '../../api';

interface Summary {
  totalXp: number;
  streak: number;
  quizAttempts: number;
  quizzesPassed: number;
  quizAverageScore: number;
  challengesCompleted: number;
  practiceAttempts: number;
  finalExamsPassed: number;
  certificates: number;
  activeDays: number;
}
interface HeatDay { date: string; count: number; xp: number; }
interface Achievement { id: string; title: string; description: string; target: number; current: number; earned: boolean; }
interface TimelineEvent { type: string; title: string; detail: string; link?: string; date: string; }

const levelClass = (count: number) => {
  if (count <= 0) return 'bg-nx-raised';
  if (count === 1) return 'bg-emerald-900';
  if (count === 2) return 'bg-emerald-700';
  if (count <= 4) return 'bg-emerald-500';
  return 'bg-emerald-300';
};

const ProfileActivity = () => {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [heatmap, setHeatmap] = useState<HeatDay[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [badges, setBadges] = useState<string[]>([]);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.get('/analytics/me/summary'),
      api.get('/analytics/me/heatmap', { params: { days: 180 } }),
      api.get('/analytics/me/achievements'),
      api.get('/analytics/me/timeline', { params: { limit: 15 } }),
    ])
      .then(([sRes, hRes, aRes, tRes]) => {
        if (cancelled) return;
        setSummary(sRes.data);
        setHeatmap(Array.isArray(hRes.data?.days) ? hRes.data.days : []);
        setAchievements(Array.isArray(aRes.data?.achievements) ? aRes.data.achievements : []);
        setBadges(Array.isArray(aRes.data?.badges) ? aRes.data.badges : []);
        setTimeline(Array.isArray(tRes.data) ? tRes.data : []);
      })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  if (loading) return <div className="p-5 rounded-2xl border border-nx-border bg-nx-raised text-xs text-nx-text0">Loading learning activity...</div>;
  if (error || !summary) return <div className="p-5 rounded-2xl border border-amber-500/30 bg-amber-500/5 text-xs text-amber-300">Could not load activity data right now.</div>;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total XP', value: summary.totalXp, icon: Star },
          { label: 'Streak', value: `${summary.streak}d`, icon: Flame },
          { label: 'Quizzes Passed', value: summary.quizzesPassed, icon: TrendingUp },
          { label: 'Challenges', value: summary.challengesCompleted, icon: Activity },
          { label: 'Active Days', value: summary.activeDays, icon: Activity },
          { label: 'Certificates', value: summary.certificates, icon: Award },
        ].map((s) => (
          <div key={s.label} className="p-4 rounded-2xl border border-nx-border bg-nx-raised">
            <s.icon size={15} className="text-cyan-400" />
            <p className="text-[10px] font-semibold text-nx-text0 mt-1.5">{s.label}</p>
            <p className="text-xl font-black text-nx-text">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Heatmap */}
      <section className="p-5 rounded-2xl border border-nx-border bg-nx-raised space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-nx-text flex items-center gap-2"><Activity size={15} className="text-emerald-400" /> Activity Heatmap (last 180 days)</h2>
          <span className="text-[12px] text-nx-text0">{summary.activeDays} active days</span>
        </div>
        <div className="overflow-x-auto pb-1">
          <div
            className="grid gap-1 w-max"
            style={{ gridTemplateRows: 'repeat(7, 12px)', gridAutoFlow: 'column' }}
            role="img"
            aria-label="Daily learning activity heatmap"
          >
            {heatmap.map((d) => (
              <span
                key={d.date}
                title={`${d.date}: ${d.count} activities${d.xp ? `, +${d.xp} XP` : ''}`}
                className={`w-3 h-3 rounded-sm ${levelClass(d.count)}`}
              />
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-nx-text0 uppercase font-bold">
          <span>Less</span>
          {[0, 1, 2, 4, 5].map((c) => <span key={c} className={`w-3 h-3 rounded-sm ${levelClass(c)}`} />)}
          <span>More</span>
        </div>
      </section>

      {/* Achievements */}
      <section className="p-5 rounded-2xl border border-nx-border bg-nx-raised space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-nx-text flex items-center gap-2"><Award size={15} className="text-amber-400" /> Achievements</h2>
          <span className="text-[12px] text-nx-text0">{achievements.filter((a) => a.earned).length}/{achievements.length} earned</span>
        </div>
        {badges.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {badges.map((b) => (
              <span key={b} className="px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[12px] font-bold">{b}</span>
            ))}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {achievements.map((a) => (
            <div key={a.id} className={`p-3 rounded-xl border ${a.earned ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-nx-border bg-nx-surface opacity-80'}`}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-nx-text">{a.title}</p>
                <span className={`text-[10px] font-semibold ${a.earned ? 'text-emerald-400' : 'text-nx-text0'}`}>{a.earned ? 'Earned' : `${a.current}/${a.target}`}</span>
              </div>
              <p className="text-[12px] text-nx-text-muted mt-1">{a.description}</p>
              {!a.earned && (
                <div className="mt-2 h-1.5 rounded-full bg-nx-raised overflow-hidden">
                  <div className="h-full bg-cyan-500 rounded-full" style={{ width: `${Math.round((a.current / a.target) * 100)}%` }} />
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Timeline */}
      <section className="p-5 rounded-2xl border border-nx-border bg-nx-raised space-y-3">
        <h2 className="text-sm font-extrabold text-nx-text flex items-center gap-2"><Activity size={15} className="text-cyan-400" /> Recent Timeline</h2>
        {timeline.length === 0 ? (
          <p className="text-xs text-nx-text0">Your learning events will appear here as you progress.</p>
        ) : (
          <ul className="divide-y divide-nx-border">
            {timeline.map((e, idx) => (
              <li key={`${e.type}-${idx}`} className="py-2.5 flex items-start gap-3 text-xs">
                <span className="w-2 h-2 rounded-full bg-cyan-500 mt-1.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-nx-text">{e.title}</p>
                  <p className="text-nx-text0">{e.detail}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[12px] text-nx-text0">{new Date(e.date).toLocaleDateString()}</p>
                  {e.link && <Link to={e.link} className="text-[12px] font-bold text-cyan-400 hover:underline">Open</Link>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default ProfileActivity;
