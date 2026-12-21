import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, Edit3, Trash2, Power, Briefcase } from 'lucide-react';
import api from '../../../api';
import { useUI } from '../../../context/UIContext';
import Dialog from '../../atoms/Dialog';
import LoadingState from '../../atoms/LoadingState';
import EmptyState from '../../atoms/EmptyState';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../ui/Table';

interface ProgramRow {
  id: number;
  slug: string;
  title: string;
  description: string;
  categorySlug: string | null;
  duration: string;
  mode: string;
  isOpen: boolean;
  _count?: { applications: number; internships: number };
}

const MODES = ['Remote', 'Onsite', 'Hybrid'];

const emptyForm = {
  title: '',
  slug: '',
  description: '',
  categorySlug: '',
  duration: '',
  mode: 'Remote',
  isOpen: true,
};

const inputCls =
  'w-full px-3 py-2 rounded-xl border border-nx-border bg-white dark:bg-nx-bg text-nx-text placeholder:text-nx-text-muted dark:placeholder:text-nx-text-subtle text-xs focus:outline-none focus:border-cyan-500';
const labelCls = 'block text-[11px] font-semibold text-nx-text-muted mb-1';

/**
 * P5-005: Admin → Internships → Programs.
 * CRUD for the public internship program catalog. Closing (isOpen=false)
 * hides a program from the public listing while keeping existing applications;
 * deletion is only allowed when no applications/records reference it.
 */
const AdminInternshipProgramsPanel = () => {
  const { addToast, confirmDialog } = useUI();
  const [programs, setPrograms] = useState<ProgramRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<ProgramRow[]>('/internship/admin/programs');
      setPrograms(Array.isArray(res.data) ? res.data : []);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load internship programs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...emptyForm });
    setDialogOpen(true);
  };

  const openEdit = (p: ProgramRow) => {
    setEditingId(p.id);
    setForm({
      title: p.title,
      slug: p.slug,
      description: p.description,
      categorySlug: p.categorySlug || '',
      duration: p.duration,
      mode: p.mode,
      isOpen: p.isOpen,
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    if (saving) return;
    setDialogOpen(false);
    setEditingId(null);
  };

  const handleSave = async () => {
    if (saving) return;
    const payload = {
      title: form.title.trim(),
      slug: form.slug.trim() || undefined,
      description: form.description.trim(),
      categorySlug: form.categorySlug.trim() || null,
      duration: form.duration.trim(),
      mode: form.mode,
      isOpen: form.isOpen,
    };
    if (!editingId && !payload.slug) {
      // Let the backend derive the slug from the title when left blank.
      delete (payload as { slug?: string }).slug;
    }
    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/internship/admin/programs/${editingId}`, payload);
        addToast('Internship program updated.', 'success');
      } else {
        await api.post('/internship/admin/programs', payload);
        addToast('Internship program created.', 'success');
      }
      setDialogOpen(false);
      setEditingId(null);
      await load();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to save internship program.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleOpen = async (p: ProgramRow) => {
    if (busyId !== null) return;
    setBusyId(p.id);
    try {
      await api.put(`/internship/admin/programs/${p.id}`, { isOpen: !p.isOpen });
      addToast(`${p.title} ${p.isOpen ? 'closed' : 'reopened'} for applications.`, 'success');
      await load();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to update program.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (p: ProgramRow) => {
    const ok = await confirmDialog({
      title: 'Delete internship program?',
      message: `Delete "${p.title}"? This is only possible when no applications or internship records reference it.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    setBusyId(p.id);
    try {
      await api.delete(`/internship/admin/programs/${p.id}`);
      addToast('Internship program deleted.', 'success');
      await load();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to delete program.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-nx-text flex items-center gap-2">
            <Briefcase size={16} className="text-cyan-500 dark:text-cyan-400" /> Internship Programs
          </h3>
          <p className="text-xs text-nx-text-muted mt-0.5">
            Manage the public catalog. Closed programs stay visible on existing applications only.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={load}
            disabled={loading}
            aria-label="Reload internship programs"
            className="p-2.5 bg-nx-raised border border-nx-border text-nx-text-muted hover:text-slate-900 dark:hover:text-nx-text rounded-xl transition disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white rounded-xl text-xs font-semibold transition shadow flex items-center gap-1.5"
          >
            <Plus size={15} /> New Program
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-nx-surface border border-nx-border shadow-sm overflow-hidden">
        {loading && programs.length === 0 ? (
          <LoadingState label="Loading internship programs…" />
        ) : error ? (
          <div className="p-6 text-center space-y-3">
            <p className="text-xs text-nx-danger font-semibold">{error}</p>
            <button
              type="button"
              onClick={load}
              className="px-4 py-2 rounded-xl border border-nx-border text-xs font-semibold text-nx-text-muted"
            >
              Retry
            </button>
          </div>
        ) : programs.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Briefcase}
              title="No internship programs yet"
              description="Create a program to start accepting applications."
              tone="neutral"
              action={{ label: 'New Program', onClick: openCreate }}
            />
          </div>
        ) : (
          <Table className="text-xs min-w-[820px]">
            <TableHeader>
              <TableRow className="border-b border-nx-border bg-nx-raised/40 text-[12px] uppercase font-black tracking-wider text-nx-text-muted">
                <TableHead className="py-3 px-4">Program</TableHead>
                <TableHead className="py-3 px-4">Duration / Mode</TableHead>
                <TableHead className="py-3 px-4">Status</TableHead>
                <TableHead className="py-3 px-4">Usage</TableHead>
                <TableHead className="py-3 px-4 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100 dark:divide-nx-border/60">
              {programs.map((p) => {
                const applications = p._count?.applications ?? 0;
                const internships = p._count?.internships ?? 0;
                const hasHistory = applications > 0 || internships > 0;
                return (
                  <TableRow key={p.id} className="align-top text-nx-text-muted">
                    <TableCell className="py-3.5 px-4">
                      <div className="font-bold text-nx-text">{p.title}</div>
                      <div className="text-[12px] text-nx-text-muted dark:text-nx-text0 font-mono">/{p.slug}</div>
                    </TableCell>
                    <TableCell className="py-3.5 px-4 whitespace-nowrap">
                      <div>{p.duration}</div>
                      <div className="text-[12px] text-nx-text-muted dark:text-nx-text0">{p.mode}</div>
                    </TableCell>
                    <TableCell className="py-3.5 px-4">
                      <span
                        className={`inline-flex px-2 py-1 rounded-lg border text-[11px] font-semibold tracking-wide ${
                          p.isOpen
                            ? 'border-emerald-200 dark:border-emerald-500/30 bg-nx-success/10 text-emerald-700 dark:text-emerald-400'
                            : 'border-nx-border bg-nx-raised text-nx-text-muted'
                        }`}
                      >
                        {p.isOpen ? 'Open' : 'Closed'}
                      </span>
                    </TableCell>
                    <TableCell className="py-3.5 px-4 whitespace-nowrap">
                      <div>{applications} application{applications === 1 ? '' : 's'}</div>
                      <div className="text-[12px] text-nx-text-muted dark:text-nx-text0">
                        {internships} intern record{internships === 1 ? '' : 's'}
                      </div>
                    </TableCell>
                    <TableCell className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => handleToggleOpen(p)}
                          disabled={busyId === p.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-nx-border text-[12px] font-semibold tracking-wide text-nx-text-muted hover:border-cyan-400 disabled:opacity-50"
                        >
                          <Power size={12} /> {p.isOpen ? 'Close' : 'Reopen'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          disabled={busyId === p.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-nx-border text-[12px] font-semibold tracking-wide text-nx-text-muted hover:border-indigo-400 disabled:opacity-50"
                        >
                          <Edit3 size={12} /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          disabled={busyId === p.id || hasHistory}
                          title={hasHistory ? 'Has applications or internship records — close it instead.' : 'Delete program'}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 text-[12px] font-semibold tracking-wide text-nx-danger hover:bg-rose-50 dark:hover:bg-rose-500/10 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Trash2 size={12} /> Delete
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog
        open={dialogOpen}
        onClose={closeDialog}
        closeOnBackdrop={false}
        title={editingId ? 'Edit Internship Program' : 'New Internship Program'}
        size="lg"
        className="bg-nx-surface border-nx-border rounded-2xl"
        busy={saving}
      >
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="ip-title" className={labelCls}>Title</label>
              <input aria-label="e.g. Cloud & DevOps Internship"
                id="ip-title"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                className={inputCls}
                placeholder="e.g. Cloud & DevOps Internship"
              />
            </div>
            <div>
              <label htmlFor="ip-slug" className={labelCls}>Slug (optional)</label>
              <input aria-label="auto-generated from title"
                id="ip-slug"
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                className={inputCls}
                placeholder="auto-generated from title"
              />
            </div>
            <div>
              <label htmlFor="ip-category" className={labelCls}>Category slug (optional)</label>
              <input aria-label="e.g. web-development"
                id="ip-category"
                value={form.categorySlug}
                onChange={(e) => setForm((f) => ({ ...f, categorySlug: e.target.value }))}
                className={inputCls}
                placeholder="e.g. web-development"
              />
            </div>
            <div>
              <label htmlFor="ip-duration" className={labelCls}>Duration</label>
              <input aria-label="e.g. 8 Weeks"
                id="ip-duration"
                value={form.duration}
                onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))}
                className={inputCls}
                placeholder="e.g. 8 Weeks"
              />
            </div>
            <div>
              <label htmlFor="ip-mode" className={labelCls}>Mode</label>
              <select aria-label="Mode"
                id="ip-mode"
                value={form.mode}
                onChange={(e) => setForm((f) => ({ ...f, mode: e.target.value }))}
                className={inputCls}
              >
                {MODES.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="ip-description" className={labelCls}>Description</label>
              <textarea aria-label="What interns will work on (at least 20 characters)."
                id="ip-description"
                rows={4}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className={inputCls}
                placeholder="What interns will work on (at least 20 characters)."
              />
            </div>
            <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs font-semibold text-nx-text-muted">
              <input
                type="checkbox"
                checked={form.isOpen}
                onChange={(e) => setForm((f) => ({ ...f, isOpen: e.target.checked }))}
              />
              Open for new applications
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-nx-border">
            <button
              type="button"
              onClick={closeDialog}
              disabled={saving}
              className="px-4 py-2 rounded-xl border border-nx-border text-xs font-semibold text-nx-text-muted disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-xs font-semibold disabled:opacity-50"
            >
              {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Create Program'}
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};

export default AdminInternshipProgramsPanel;
