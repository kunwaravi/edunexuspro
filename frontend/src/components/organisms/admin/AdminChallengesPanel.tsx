import { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2, Save, Edit3, Code2 } from 'lucide-react';
import api from '../../../api';
import { useUI } from '../../../context/UIContext';
import LoadingState from '../../atoms/LoadingState';
import ErrorState from '../../atoms/ErrorState';
import EmptyState from '../../atoms/EmptyState';

interface AdminChallenge {
  id: number;
  courseId: string;
  moduleId: number;
  title: string;
  dashedName: string;
  challengeType: string;
  description: string;
  instructions: string;
  seedCode: string;
  solutionCode?: string | null;
  testCode: string;
  hints?: string[];
  order: number;
  isPublished: boolean;
  module?: { id: number; week: number; title: string };
}
interface CourseOption { id: string; title: string; }
interface ModuleOption { id: number; week: number; title: string; }

const TYPES = ['HTML', 'CSS', 'JavaScript', 'Python', 'C', 'C++', 'SQL'];
const inputClass =
  'w-full px-3 py-2 rounded-xl bg-nx-bg border border-nx-border text-sm text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-cyan-500';
const btnPrimary =
  'px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-600 text-slate-950 text-xs font-bold transition inline-flex items-center gap-1.5';

const emptyForm = {
  moduleId: 0,
  title: '',
  dashedName: '',
  challengeType: 'JavaScript',
  order: 0,
  description: '',
  instructions: '',
  seedCode: '',
  solutionCode: '',
  testCode: '',
  hints: '',
  isPublished: true,
};

const AdminChallengesPanel = () => {
  const { addToast, confirmDialog } = useUI();
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [courseId, setCourseId] = useState('');
  const [modules, setModules] = useState<ModuleOption[]>([]);
  const [challenges, setChallenges] = useState<AdminChallenge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ ...emptyForm });

  const loadCourses = useCallback(async () => {
    try {
      const res = await api.get('/courses');
      const list = Array.isArray(res.data) ? res.data.map((c: any) => ({ id: c.id, title: c.title })) : [];
      setCourses(list);
      if (list.length > 0) setCourseId((prev) => prev || list[0].id);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load courses.');
    }
  }, []);

  const loadCourseData = useCallback(async (cid: string) => {
    if (!cid) return;
    setLoading(true);
    setError(null);
    try {
      const [modulesRes, challengesRes] = await Promise.all([
        api.get(`/challenges/admin/modules/${encodeURIComponent(cid)}`),
        api.get(`/challenges/admin/all?courseId=${encodeURIComponent(cid)}`),
      ]);
      const mods: ModuleOption[] = Array.isArray(modulesRes.data) ? modulesRes.data : [];
      setModules(mods);
      setChallenges(Array.isArray(challengesRes.data) ? challengesRes.data : []);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load challenges.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadCourses(); }, [loadCourses]);
  useEffect(() => { if (courseId) loadCourseData(courseId); }, [courseId, loadCourseData]);

  const resetForm = () => {
    setForm({ ...emptyForm, moduleId: modules[0]?.id ?? 0 });
    setEditingId(null);
    setShowForm(false);
  };

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...emptyForm, moduleId: modules[0]?.id ?? 0, order: challenges.length });
    setShowForm(true);
  };

  const openEdit = (c: AdminChallenge) => {
    setEditingId(c.id);
    setForm({
      moduleId: c.moduleId,
      title: c.title,
      dashedName: c.dashedName,
      challengeType: c.challengeType,
      order: c.order,
      description: c.description,
      instructions: c.instructions,
      seedCode: c.seedCode,
      solutionCode: c.solutionCode || '',
      testCode: c.testCode,
      hints: (c.hints || []).join('\n'),
      isPublished: c.isPublished,
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.title.trim() || !form.dashedName.trim() || !form.moduleId) {
      addToast('Title, dashedName and module are required.', 'warning');
      return;
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.dashedName.trim())) {
      addToast('dashedName must be lowercase words separated by hyphens.', 'warning');
      return;
    }
    const payload = {
      moduleId: Number(form.moduleId),
      title: form.title.trim(),
      dashedName: form.dashedName.trim(),
      challengeType: form.challengeType,
      order: Number(form.order),
      description: form.description,
      instructions: form.instructions,
      seedCode: form.seedCode,
      solutionCode: form.solutionCode || null,
      testCode: form.testCode,
      hints: form.hints.split('\n').map((h) => h.trim()).filter(Boolean),
      isPublished: form.isPublished,
    };
    try {
      if (editingId) {
        await api.put(`/challenges/admin/${editingId}`, payload);
        addToast('Challenge updated.', 'success');
      } else {
        await api.post('/challenges/admin', payload);
        addToast('Challenge created.', 'success');
      }
      resetForm();
      await loadCourseData(courseId);
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to save challenge.', 'error');
    }
  };

  const handleDelete = async (c: AdminChallenge) => {
    const ok = await confirmDialog({
      title: 'Delete challenge?',
      message: `Delete "${c.title}"? Student completion records will be removed with it.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/challenges/admin/${c.id}`);
      addToast('Challenge deleted.', 'success');
      await loadCourseData(courseId);
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to delete challenge.', 'error');
    }
  };

  const setField = (key: keyof typeof emptyForm, value: any) => setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-nx-text flex items-center gap-2"><Code2 size={18} /> Coding Challenges</h2>
          <p className="text-xs text-nx-text-muted">Manage challenge seed, instructions, tests and progressive hints (HTML/CSS/JS/Python/C/C++/SQL).</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select className={`${inputClass} max-w-xs`} value={courseId} onChange={(e) => { setCourseId(e.target.value); resetForm(); }} aria-label="Select course">
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
          <button type="button" onClick={openCreate} className={btnPrimary} disabled={!courseId || modules.length === 0}>
            <Plus size={14} /> Add Challenge
          </button>
        </div>
      </div>

      {showForm && (
        <div className="p-4 rounded-2xl border border-nx-border bg-nx-surface space-y-3">
          <div className="grid sm:grid-cols-3 gap-2">
            <input aria-label="Title" className={inputClass} placeholder="Title *" value={form.title} onChange={(e) => setField('title', e.target.value)} />
            <input aria-label="dashed-name" className={inputClass} placeholder="dashed-name *" value={form.dashedName} onChange={(e) => setField('dashedName', e.target.value)} />
            <select className={inputClass} value={form.challengeType} onChange={(e) => setField('challengeType', e.target.value)} aria-label="Challenge type">
              {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select className={inputClass} value={form.moduleId} onChange={(e) => setField('moduleId', Number(e.target.value))} aria-label="Module">
              <option value={0}>Select module...</option>
              {modules.map((m) => <option key={m.id} value={m.id}>Week {m.week} · {m.title}</option>)}
            </select>
            <input className={inputClass} type="number" min={0} value={form.order} onChange={(e) => setField('order', Number(e.target.value))} aria-label="Order" />
            <label className="flex items-center gap-2 text-xs text-nx-text px-2">
              <input type="checkbox" checked={form.isPublished} onChange={(e) => setField('isPublished', e.target.checked)} /> Published
            </label>
          </div>
          <textarea aria-label="Description (markdown)" className={inputClass} rows={2} placeholder="Description (markdown)" value={form.description} onChange={(e) => setField('description', e.target.value)} />
          <textarea aria-label="Instructions (markdown)" className={inputClass} rows={2} placeholder="Instructions (markdown)" value={form.instructions} onChange={(e) => setField('instructions', e.target.value)} />
          <div className="grid sm:grid-cols-2 gap-2">
            <textarea aria-label="Seed / starter code (SQL = DB bootstrap)" className={`${inputClass} font-mono`} rows={4} placeholder="Seed / starter code (SQL = DB bootstrap)" value={form.seedCode} onChange={(e) => setField('seedCode', e.target.value)} />
            <textarea aria-label="Solution code (optional, never sent to students)" className={`${inputClass} font-mono`} rows={4} placeholder="Solution code (optional, never sent to students)" value={form.solutionCode} onChange={(e) => setField('solutionCode', e.target.value)} />
          </div>
          <textarea aria-label="Test code (one JS assertion per line)" className={`${inputClass} font-mono`} rows={4} placeholder="Test code (one JS assertion per line)" value={form.testCode} onChange={(e) => setField('testCode', e.target.value)} />
          <textarea aria-label="Hints (one per line, shown progressively)" className={inputClass} rows={3} placeholder="Hints (one per line, shown progressively)" value={form.hints} onChange={(e) => setField('hints', e.target.value)} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={resetForm} className="px-4 py-2 rounded-xl border border-nx-border text-nx-text text-xs font-semibold">Cancel</button>
            <button type="button" onClick={handleSave} className={btnPrimary}><Save size={14} /> {editingId ? 'Update Challenge' : 'Create Challenge'}</button>
          </div>
        </div>
      )}

      {loading ? (
        <LoadingState label="Loading challenges..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadCourseData(courseId)} />
      ) : challenges.length === 0 ? (
        <EmptyState title="No challenges for this course" description="Use Add Challenge to create the first one." />
      ) : (
        <div className="space-y-2">
          {challenges.map((c) => (
            <div key={c.id} className="p-4 rounded-2xl border border-nx-border bg-nx-surface flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">{c.challengeType}</span>
                  <p className="text-sm font-semibold text-nx-text">{c.title}</p>
                  {!c.isPublished && <span className="text-[12px] font-semibold text-amber-400">Draft</span>}
                </div>
                <p className="text-xs text-nx-text0 mt-1">
                  {c.dashedName} · {c.module ? `Week ${c.module.week}` : `Module ${c.moduleId}`} · order {c.order} · {(c.hints || []).length} hints
                </p>
              </div>
              <div className="flex gap-1.5 shrink-0">
                <button type="button" onClick={() => openEdit(c)} className="p-2 rounded-lg border border-nx-border text-nx-text hover:border-cyan-500" aria-label="Edit challenge"><Edit3 size={14} /></button>
                <button type="button" onClick={() => handleDelete(c)} className="p-2 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10" aria-label="Delete challenge"><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminChallengesPanel;
