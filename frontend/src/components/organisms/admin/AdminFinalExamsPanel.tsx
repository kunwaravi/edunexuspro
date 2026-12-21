import { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2, Save, Edit3, FileQuestion } from 'lucide-react';
import api from '../../../api';
import { useUI } from '../../../context/UIContext';
import LoadingState from '../../atoms/LoadingState';
import ErrorState from '../../atoms/ErrorState';
import EmptyState from '../../atoms/EmptyState';

interface ExamQuestion {
  id: number;
  courseId: string;
  text: string;
  options: string[];
  correctAnswer: string;
  explanation?: string | null;
}
interface CourseOption { id: string; title: string; }

const inputClass =
  'w-full px-3 py-2 rounded-xl bg-nx-bg border border-nx-border text-sm text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-cyan-500';
const btnPrimary =
  'px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-600 text-slate-950 text-xs font-bold transition inline-flex items-center gap-1.5';

const emptyForm = { text: '', options: ['', '', '', ''], correctAnswer: '', explanation: '' };

const AdminFinalExamsPanel = () => {
  const { addToast, confirmDialog } = useUI();
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [courseId, setCourseId] = useState('');
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);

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

  const loadQuestions = useCallback(async (cid: string) => {
    if (!cid) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/final-exam/admin/${encodeURIComponent(cid)}/questions`);
      setQuestions(Array.isArray(res.data) ? res.data : []);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load final exam questions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadCourses(); }, [loadCourses]);
  useEffect(() => { if (courseId) loadQuestions(courseId); }, [courseId, loadQuestions]);

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(false);
  };

  const handleSave = async () => {
    if (!courseId) return;
    if (!form.text.trim() || form.options.some((o) => !o.trim()) || !form.correctAnswer.trim()) {
      addToast('Question text, all 4 options and correct answer are required.', 'warning');
      return;
    }
    if (!form.options.includes(form.correctAnswer.trim())) {
      addToast('Correct answer must exactly match one of the options.', 'warning');
      return;
    }
    const payload = {
      text: form.text.trim(),
      options: form.options.map((o) => o.trim()),
      correctAnswer: form.correctAnswer.trim(),
      explanation: form.explanation.trim() || null,
    };
    try {
      if (editingId) {
        await api.put(`/final-exam/admin/questions/${editingId}`, payload);
        addToast('Final exam question updated.', 'success');
      } else {
        await api.post(`/final-exam/admin/${encodeURIComponent(courseId)}/questions`, payload);
        addToast('Final exam question added.', 'success');
      }
      resetForm();
      await loadQuestions(courseId);
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to save question.', 'error');
    }
  };

  const handleEdit = (q: ExamQuestion) => {
    setEditingId(q.id);
    setForm({
      text: q.text,
      options: [q.options[0] || '', q.options[1] || '', q.options[2] || '', q.options[3] || ''],
      correctAnswer: q.correctAnswer,
      explanation: q.explanation || '',
    });
    setShowForm(true);
  };

  const handleDelete = async (q: ExamQuestion) => {
    const ok = await confirmDialog({
      title: 'Delete final exam question?',
      message: 'This question will be removed from the final exam bank.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/final-exam/admin/questions/${q.id}`);
      addToast('Question deleted.', 'success');
      await loadQuestions(courseId);
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to delete question.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-nx-text flex items-center gap-2"><FileQuestion size={18} /> Final Exams</h2>
          <p className="text-xs text-nx-text-muted">Manage per-course final exam question banks (free to take).</p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <select
            className={`${inputClass} max-w-xs`}
            value={courseId}
            onChange={(e) => { setCourseId(e.target.value); resetForm(); }}
            aria-label="Select course"
          >
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
          <button type="button"
            onClick={() => { setShowForm((v) => !v); setEditingId(null); setForm(emptyForm); }}
            className={btnPrimary}
            disabled={!courseId}
          >
            <Plus size={14} /> {showForm ? 'Close' : 'Add Question'}
          </button>
        </div>
      </div>

      {showForm && (
        <div className="p-4 rounded-2xl border border-nx-border bg-nx-surface space-y-3">
          <textarea aria-label="Question text"
            className={inputClass}
            rows={2}
            placeholder="Question text *"
            value={form.text}
            onChange={(e) => setForm({ ...form, text: e.target.value })}
          />
          <div className="grid sm:grid-cols-2 gap-2">
            {form.options.map((opt, idx) => (
              <input aria-label="Option"
                key={idx}
                className={inputClass}
                placeholder={`Option ${idx + 1} *`}
                value={opt}
                onChange={(e) => {
                  const next = [...form.options];
                  next[idx] = e.target.value;
                  setForm({ ...form, options: next });
                }}
              />
            ))}
          </div>
          <input aria-label="Correct answer (must match one option)"
            className={inputClass}
            placeholder="Correct answer (must match one option) *"
            value={form.correctAnswer}
            onChange={(e) => setForm({ ...form, correctAnswer: e.target.value })}
          />
          <textarea aria-label="Explanation (optional)"
            className={inputClass}
            rows={2}
            placeholder="Explanation (optional)"
            value={form.explanation}
            onChange={(e) => setForm({ ...form, explanation: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={resetForm} className="px-4 py-2 rounded-xl border border-nx-border text-nx-text text-xs font-semibold">Cancel</button>
            <button type="button" onClick={handleSave} className={btnPrimary}><Save size={14} /> {editingId ? 'Update Question' : 'Save Question'}</button>
          </div>
        </div>
      )}

      {loading ? (
        <LoadingState label="Loading final exam questions..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadQuestions(courseId)} />
      ) : questions.length === 0 ? (
        <EmptyState title="No final exam questions yet" description="Add questions for this course to enable its final exam." />
      ) : (
        <div className="space-y-2">
          {questions.map((q, idx) => (
            <div key={q.id} className="p-4 rounded-2xl border border-nx-border bg-nx-surface flex items-start gap-3">
              <span className="text-xs font-black text-cyan-400 mt-0.5">{idx + 1}.</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-nx-text">{q.text}</p>
                <p className="text-xs text-nx-text-muted mt-1">Options: {q.options.join(' · ')}</p>
                <p className="text-xs text-emerald-400 mt-1">Correct: {q.correctAnswer}</p>
                {q.explanation && <p className="text-xs text-cyan-300/80 mt-1">Explanation: {q.explanation}</p>}
              </div>
              <div className="flex gap-1.5 shrink-0">
                <button type="button" onClick={() => handleEdit(q)} className="p-2 rounded-lg border border-nx-border text-nx-text hover:border-cyan-500" aria-label="Edit question"><Edit3 size={14} /></button>
                <button type="button" onClick={() => handleDelete(q)} className="p-2 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10" aria-label="Delete question"><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminFinalExamsPanel;
