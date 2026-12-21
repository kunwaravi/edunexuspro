import { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2, Save, ArrowUp, ArrowDown, ChevronDown, ChevronRight, Map } from 'lucide-react';
import api from '../../../api';
import { useUI } from '../../../context/UIContext';
import LoadingState from '../../atoms/LoadingState';
import ErrorState from '../../atoms/ErrorState';
import EmptyState from '../../atoms/EmptyState';

interface PathCourseLink {
  order: number;
  course: { id: string; title: string };
}
interface LearningPath {
  id: number;
  slug: string;
  title: string;
  description: string;
  level?: string | null;
  duration?: string | null;
  isPublished: boolean;
  sortOrder: number;
  courses: PathCourseLink[];
}
interface CourseOption {
  id: string;
  title: string;
}

const inputClass =
  'w-full px-3 py-2 rounded-xl bg-nx-bg border border-nx-border text-sm text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-cyan-500';
const btnPrimary =
  'px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-600 text-slate-950 text-xs font-bold transition inline-flex items-center gap-1.5';
const btnGhost =
  'px-3 py-1.5 rounded-lg border border-nx-border hover:border-nx-border-strong text-xs font-bold text-nx-text transition inline-flex items-center gap-1';

const AdminLearningPathsPanel = () => {
  const { addToast, confirmDialog } = useUI();
  const [paths, setPaths] = useState<LearningPath[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Record<number, Partial<LearningPath>>>({});
  const [showCreate, setShowCreate] = useState(false);
  const [newPath, setNewPath] = useState({ title: '', slug: '', description: '', level: '', duration: '', sortOrder: 0 });
  const [addCourseId, setAddCourseId] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pathsRes, coursesRes] = await Promise.all([
        api.get('/learning-paths/admin/all'),
        api.get('/courses'),
      ]);
      setPaths(Array.isArray(pathsRes.data) ? pathsRes.data : []);
      setCourses(Array.isArray(coursesRes.data) ? coursesRes.data.map((c: any) => ({ id: c.id, title: c.title })) : []);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load learning paths.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async () => {
    if (!newPath.title.trim()) {
      addToast('Title is required.', 'warning');
      return;
    }
    try {
      await api.post('/learning-paths', newPath);
      addToast('Learning path created.', 'success');
      setShowCreate(false);
      setNewPath({ title: '', slug: '', description: '', level: '', duration: '', sortOrder: 0 });
      await load();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to create path.', 'error');
    }
  };

  const handleSave = async (path: LearningPath) => {
    const patch = editing[path.id] || {};
    try {
      await api.put(`/learning-paths/${path.id}`, {
        title: patch.title ?? path.title,
        slug: patch.slug ?? path.slug,
        description: patch.description ?? path.description,
        level: patch.level !== undefined ? patch.level : path.level,
        duration: patch.duration !== undefined ? patch.duration : path.duration,
        isPublished: patch.isPublished !== undefined ? patch.isPublished : path.isPublished,
        sortOrder: patch.sortOrder !== undefined ? Number(patch.sortOrder) : path.sortOrder,
      });
      addToast('Learning path saved.', 'success');
      setEditing((prev) => {
        const next = { ...prev };
        delete next[path.id];
        return next;
      });
      await load();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to save path.', 'error');
    }
  };

  const handleDelete = async (path: LearningPath) => {
    const ok = await confirmDialog({
      title: 'Delete learning path?',
      message: `Delete "${path.title}"? Courses themselves are not deleted.`,
      confirmLabel: 'Delete Path',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/learning-paths/${path.id}`);
      addToast('Learning path deleted.', 'success');
      await load();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to delete path.', 'error');
    }
  };

  const handleAddCourse = async (pathId: number) => {
    const courseId = addCourseId[pathId];
    if (!courseId) return;
    try {
      await api.post(`/learning-paths/${pathId}/courses`, { courseId });
      addToast('Course added to path.', 'success');
      setAddCourseId((prev) => ({ ...prev, [pathId]: '' }));
      await load();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to add course.', 'error');
    }
  };

  const handleRemoveCourse = async (pathId: number, courseId: string, title: string) => {
    const ok = await confirmDialog({
      title: 'Remove course from path?',
      message: `Remove "${title}" from this path? The course itself stays in the catalog.`,
      confirmLabel: 'Remove',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/learning-paths/${pathId}/courses/${encodeURIComponent(courseId)}`);
      addToast('Course removed from path.', 'success');
      await load();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to remove course.', 'error');
    }
  };

  const handleMove = async (path: LearningPath, index: number, dir: -1 | 1) => {
    const ids = path.courses.map((c) => c.course.id);
    const target = index + dir;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    try {
      await api.put(`/learning-paths/${path.id}/courses/reorder`, { courseIds: ids });
      addToast('Course order updated.', 'success');
      await load();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to reorder courses.', 'error');
    }
  };

  if (loading) return <LoadingState label="Loading learning paths..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-nx-text flex items-center gap-2"><Map size={18} /> Learning Paths</h2>
          <p className="text-xs text-nx-text-muted">Ordered free course tracks shown at <code>/paths</code>.</p>
        </div>
        <button type="button" onClick={() => setShowCreate((v) => !v)} className={btnPrimary}>
          <Plus size={14} /> {showCreate ? 'Close' : 'New Path'}
        </button>
      </div>

      {showCreate && (
        <div className="p-4 rounded-2xl border border-nx-border bg-nx-surface grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input aria-label="Title" className={inputClass} placeholder="Title *" value={newPath.title} onChange={(e) => setNewPath({ ...newPath, title: e.target.value })} />
          <input aria-label="Slug (auto if blank)" className={inputClass} placeholder="Slug (auto if blank)" value={newPath.slug} onChange={(e) => setNewPath({ ...newPath, slug: e.target.value })} />
          <input aria-label="Level (e.g. Beginner)" className={inputClass} placeholder="Level (e.g. Beginner)" value={newPath.level} onChange={(e) => setNewPath({ ...newPath, level: e.target.value })} />
          <input aria-label="Duration (e.g. Self-paced)" className={inputClass} placeholder="Duration (e.g. Self-paced)" value={newPath.duration} onChange={(e) => setNewPath({ ...newPath, duration: e.target.value })} />
          <textarea aria-label="Description" className={`${inputClass} sm:col-span-2`} rows={2} placeholder="Description" value={newPath.description} onChange={(e) => setNewPath({ ...newPath, description: e.target.value })} />
          <div className="sm:col-span-2 flex justify-end">
            <button type="button" onClick={handleCreate} className={btnPrimary}><Save size={14} /> Create Path</button>
          </div>
        </div>
      )}

      {paths.length === 0 ? (
        <EmptyState title="No learning paths yet" description="Create your first learning path to get started." />
      ) : (
        <div className="space-y-3">
          {paths.map((path) => {
            const isOpen = expandedId === path.id;
            const draft = editing[path.id] || {};
            const usedIds = new Set(path.courses.map((c) => c.course.id));
            const available = courses.filter((c) => !usedIds.has(c.id));
            return (
              <div key={path.id} className="rounded-2xl border border-nx-border bg-nx-surface overflow-hidden">
                <div className="p-4 flex flex-col lg:flex-row lg:items-center gap-3">
                  <button type="button"
                    onClick={() => setExpandedId(isOpen ? null : path.id)}
                    className="p-2 rounded-lg border border-nx-border hover:border-nx-border-strong text-nx-text shrink-0 self-start"
                    aria-label={isOpen ? 'Collapse path' : 'Expand path'}
                  >
                    {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </button>
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      className={inputClass}
                      value={draft.title ?? path.title}
                      onChange={(e) => setEditing((prev) => ({ ...prev, [path.id]: { ...prev[path.id], title: e.target.value } }))}
                      aria-label="Path title"
                    />
                    <input
                      className={inputClass}
                      value={draft.slug ?? path.slug}
                      onChange={(e) => setEditing((prev) => ({ ...prev, [path.id]: { ...prev[path.id], slug: e.target.value } }))}
                      aria-label="Path slug"
                    />
                    <input
                      className={`${inputClass} sm:col-span-2`}
                      value={draft.description ?? path.description}
                      onChange={(e) => setEditing((prev) => ({ ...prev, [path.id]: { ...prev[path.id], description: e.target.value } }))}
                      aria-label="Path description"
                    />
                    <div className="flex flex-wrap items-center gap-2 text-xs text-nx-text-muted">
                      <span>{path.courses.length} courses</span>
                      <label className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={draft.isPublished ?? path.isPublished}
                          onChange={(e) => setEditing((prev) => ({ ...prev, [path.id]: { ...prev[path.id], isPublished: e.target.checked } }))}
                        /> Published
                      </label>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button type="button" onClick={() => handleSave(path)} className={btnPrimary}><Save size={13} /> Save</button>
                    <button type="button" onClick={() => handleDelete(path)} className="p-2 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10" aria-label="Delete path">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-nx-border p-4 space-y-3 bg-nx-raised">
                    {path.courses.length === 0 ? (
                      <p className="text-xs text-nx-text0">No courses in this path yet.</p>
                    ) : (
                      <ol className="space-y-2">
                        {path.courses.map((link, idx) => (
                          <li key={link.course.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-nx-surface border border-nx-border">
                            <span className="text-xs font-black text-cyan-400 w-6">{idx + 1}.</span>
                            <span className="flex-1 text-sm text-nx-text truncate">{link.course.title}</span>
                            <button type="button" onClick={() => handleMove(path, idx, -1)} disabled={idx === 0} className={`${btnGhost} disabled:opacity-30`} aria-label="Move up"><ArrowUp size={12} /></button>
                            <button type="button" onClick={() => handleMove(path, idx, 1)} disabled={idx === path.courses.length - 1} className={`${btnGhost} disabled:opacity-30`} aria-label="Move down"><ArrowDown size={12} /></button>
                            <button type="button" onClick={() => handleRemoveCourse(path.id, link.course.id, link.course.title)} className="p-1.5 text-red-400 hover:text-red-300" aria-label="Remove course"><Trash2 size={14} /></button>
                          </li>
                        ))}
                      </ol>
                    )}
                    <div className="flex flex-wrap gap-2 items-center">
                      <select
                        className={`${inputClass} max-w-sm`}
                        value={addCourseId[path.id] || ''}
                        onChange={(e) => setAddCourseId((prev) => ({ ...prev, [path.id]: e.target.value }))}
                        aria-label="Select course to add"
                      >
                        <option value="">Select a course...</option>
                        {available.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                      </select>
                      <button type="button" onClick={() => handleAddCourse(path.id)} disabled={!addCourseId[path.id]} className={`${btnPrimary} disabled:opacity-40`}>
                        <Plus size={13} /> Add Course
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdminLearningPathsPanel;
