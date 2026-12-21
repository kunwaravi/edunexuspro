import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Save, Edit3, Search } from 'lucide-react';
import api from '../../../api';
import { useUI } from '../../../context/UIContext';
import LoadingState from '../../atoms/LoadingState';
import EmptyState from '../../atoms/EmptyState';

interface PracticeQ {
  id: number; category: string; topic: string; difficulty: string; text: string;
  options: string[]; correctAnswer: string; explanation?: string | null;
}

const inputClass = 'w-full px-3 py-2 rounded-xl bg-nx-bg border border-nx-border text-sm text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-cyan-500';
const btnPrimary = 'px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-600 text-slate-950 text-xs font-bold transition inline-flex items-center gap-1.5';
const emptyForm = { category: '', topic: '', difficulty: 'Easy', text: '', options: ['', '', '', ''], correctAnswer: '', explanation: '' };

const AdminPracticePanel = () => {
  const { addToast, confirmDialog } = useUI();
  const [questions, setQuestions] = useState<PracticeQ[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ ...emptyForm });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/practice/admin/questions', { params: { search: search || undefined, page, limit: 50 } });
      setQuestions(res.data.questions || []);
      setMeta(res.data.meta || { total: 0, page: 1, totalPages: 1 });
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to load practice questions.', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, page, addToast]);

  useEffect(() => { load(); }, [load]);

  const resetForm = () => { setForm({ ...emptyForm }); setEditingId(null); setShowForm(false); };

  const openEdit = (q: PracticeQ) => {
    setEditingId(q.id);
    setForm({
      category: q.category, topic: q.topic, difficulty: q.difficulty, text: q.text,
      options: [q.options[0] || '', q.options[1] || '', q.options[2] || '', q.options[3] || ''],
      correctAnswer: q.correctAnswer, explanation: q.explanation || '',
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.category.trim() || !form.topic.trim() || !form.text.trim() || form.options.some((o) => !o.trim()) || !form.correctAnswer.trim()) {
      addToast('Category, topic, text, all 4 options and correct answer are required.', 'warning');
      return;
    }
    if (!form.options.includes(form.correctAnswer.trim())) {
      addToast('Correct answer must match one of the options.', 'warning');
      return;
    }
    const payload = {
      category: form.category.trim(), topic: form.topic.trim(), difficulty: form.difficulty.trim(),
      text: form.text.trim(), options: form.options.map((o) => o.trim()),
      correctAnswer: form.correctAnswer.trim(), explanation: form.explanation.trim() || null,
    };
    try {
      if (editingId) await api.put(`/practice/admin/questions/${editingId}`, payload);
      else await api.post('/practice/admin/questions', payload);
      addToast(editingId ? 'Question updated.' : 'Question created.', 'success');
      resetForm();
      await load();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to save question.', 'error');
    }
  };

  const handleDelete = async (q: PracticeQ) => {
    const ok = await confirmDialog({ title: 'Delete practice question?', message: q.text.slice(0, 120), confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try {
      await api.delete(`/practice/admin/questions/${q.id}`);
      addToast('Question deleted.', 'success');
      await load();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to delete.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-nx-text">Practice Arena Questions</h2>
          <p className="text-xs text-nx-text-muted">{meta.total} questions in the bank.</p>
        </div>
        <button type="button" onClick={() => { setShowForm((v) => !v); setEditingId(null); setForm({ ...emptyForm }); }} className={btnPrimary}>
          <Plus size={14} /> {showForm ? 'Close' : 'Add Question'}
        </button>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); setPage(1); setSearch(searchInput.trim()); }} className="flex gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-nx-text0" />
          <input aria-label="Search questions or topics..." value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search questions or topics..." className="w-full pl-8 pr-3 py-2 rounded-xl bg-nx-bg border border-nx-border text-sm text-nx-text" />
        </div>
        <button type="submit" className="px-4 py-2 rounded-xl border border-nx-border text-xs font-bold text-nx-text">Search</button>
      </form>

      {showForm && (
        <div className="p-4 rounded-2xl border border-nx-border bg-nx-surface space-y-3">
          <div className="grid sm:grid-cols-3 gap-2">
            <input aria-label="Category" className={inputClass} placeholder="Category *" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            <input aria-label="Topic" className={inputClass} placeholder="Topic *" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
            <select className={inputClass} value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })} aria-label="Difficulty">
              {['Easy', 'Medium', 'Hard'].map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <textarea aria-label="Question text" className={inputClass} rows={2} placeholder="Question text *" value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} />
          <div className="grid sm:grid-cols-2 gap-2">
            {form.options.map((opt, idx) => (
              <input aria-label="Option" key={idx} className={inputClass} placeholder={`Option ${idx + 1} *`} value={opt} onChange={(e) => { const next = [...form.options]; next[idx] = e.target.value; setForm({ ...form, options: next }); }} />
            ))}
          </div>
          <input aria-label="Correct answer (must match one option)" className={inputClass} placeholder="Correct answer (must match one option) *" value={form.correctAnswer} onChange={(e) => setForm({ ...form, correctAnswer: e.target.value })} />
          <textarea aria-label="Explanation (optional)" className={inputClass} rows={2} placeholder="Explanation (optional)" value={form.explanation} onChange={(e) => setForm({ ...form, explanation: e.target.value })} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={resetForm} className="px-4 py-2 rounded-xl border border-nx-border text-nx-text text-xs font-semibold">Cancel</button>
            <button type="button" onClick={handleSave} className={btnPrimary}><Save size={14} /> {editingId ? 'Update' : 'Save'}</button>
          </div>
        </div>
      )}

      {loading ? (
        <LoadingState label="Loading practice questions..." />
      ) : questions.length === 0 ? (
        <EmptyState title="No practice questions" description="Add your first practice question." />
      ) : (
        <div className="space-y-2">
          {questions.map((q) => (
            <div key={q.id} className="p-4 rounded-2xl border border-nx-border bg-nx-surface flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap gap-2 items-center text-[12px] font-semibold">
                  <span className="text-cyan-300">{q.category}</span><span className="text-nx-text0">{q.topic}</span><span className="text-amber-400">{q.difficulty}</span>
                </div>
                <p className="text-sm text-nx-text mt-1">{q.text}</p>
                <p className="text-[12px] text-emerald-400 mt-1">Correct: {q.correctAnswer}</p>
              </div>
              <div className="flex gap-1.5 shrink-0">
                <button type="button" onClick={() => openEdit(q)} className="p-2 rounded-lg border border-nx-border text-nx-text" aria-label="Edit question"><Edit3 size={14} /></button>
                <button type="button" onClick={() => handleDelete(q)} className="p-2 rounded-lg border border-red-500/30 text-red-400" aria-label="Delete question"><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
          {meta.totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 rounded-lg border border-nx-border text-xs text-nx-text disabled:opacity-30">Previous</button>
              <span className="text-xs text-nx-text-muted">Page {meta.page} of {meta.totalPages}</span>
              <button type="button" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 rounded-lg border border-nx-border text-xs text-nx-text disabled:opacity-30">Next</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminPracticePanel;
