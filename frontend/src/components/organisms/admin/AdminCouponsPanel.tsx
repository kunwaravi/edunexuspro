import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Save, Edit3, Ticket } from 'lucide-react';
import api from '../../../api';
import { useUI } from '../../../context/UIContext';
import LoadingState from '../../atoms/LoadingState';
import EmptyState from '../../atoms/EmptyState';

interface Coupon {
  id: string; code: string; description?: string | null; discountType: string; discountValue: number;
  active: boolean; maxRedemptions: number; redemptionCount: number;
  validFrom?: string | null; validUntil?: string | null;
}

const inputClass = 'w-full px-3 py-2 rounded-xl bg-nx-bg border border-nx-border text-sm text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-cyan-500';
const btnPrimary = 'px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-600 text-slate-950 text-xs font-bold transition inline-flex items-center gap-1.5';
const emptyForm = { code: '', description: '', discountType: 'FLAT', discountValue: 100, maxRedemptions: 1, active: true, validFrom: '', validUntil: '' };

const toDateInput = (iso?: string | null) => (iso ? String(iso).slice(0, 10) : '');

const AdminCouponsPanel = () => {
  const { addToast, confirmDialog } = useUI();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/payments/admin/coupons');
      setCoupons(Array.isArray(res.data) ? res.data : []);
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to load coupons.', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  const resetForm = () => { setForm({ ...emptyForm }); setEditingId(null); setShowForm(false); };

  const openEdit = (c: Coupon) => {
    setEditingId(c.id);
    setForm({
      code: c.code, description: c.description || '', discountType: c.discountType,
      discountValue: c.discountValue, maxRedemptions: c.maxRedemptions, active: c.active,
      validFrom: toDateInput(c.validFrom), validUntil: toDateInput(c.validUntil),
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.code.trim() || !form.discountValue || form.discountValue <= 0) {
      addToast('Code and a positive discount value are required.', 'warning');
      return;
    }
    const payload = {
      code: form.code.trim().toUpperCase(), description: form.description.trim() || null,
      discountType: form.discountType, discountValue: Number(form.discountValue),
      maxRedemptions: Number(form.maxRedemptions), active: form.active,
      validFrom: form.validFrom || null, validUntil: form.validUntil || null,
    };
    try {
      if (editingId) await api.put(`/payments/admin/coupons/${editingId}`, payload);
      else await api.post('/payments/admin/coupons', payload);
      addToast(editingId ? 'Coupon updated.' : 'Coupon created.', 'success');
      resetForm();
      await load();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to save coupon.', 'error');
    }
  };

  const handleDelete = async (c: Coupon) => {
    const ok = await confirmDialog({ title: 'Delete coupon?', message: `Delete ${c.code}?`, confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try {
      await api.delete(`/payments/admin/coupons/${c.id}`);
      addToast('Coupon deleted.', 'success');
      await load();
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to delete coupon.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-nx-text flex items-center gap-2"><Ticket size={18} /> Coupons</h2>
          <p className="text-xs text-nx-text-muted">Discount codes applied to certificate payments.</p>
        </div>
        <button type="button" onClick={() => { setShowForm((v) => !v); setEditingId(null); setForm({ ...emptyForm }); }} className={btnPrimary}>
          <Plus size={14} /> {showForm ? 'Close' : 'New Coupon'}
        </button>
      </div>

      {showForm && (
        <div className="p-4 rounded-2xl border border-nx-border bg-nx-surface space-y-3">
          <div className="grid sm:grid-cols-3 gap-2">
            <input aria-label="CODE" className={inputClass} placeholder="CODE *" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
            <select className={inputClass} value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })} aria-label="Discount type">
              <option value="FLAT">FLAT (₹)</option>
              <option value="PERCENT">PERCENT (%)</option>
            </select>
            <input aria-label="Discount value" className={inputClass} type="number" min={1} placeholder="Discount value *" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: Number(e.target.value) })} />
            <input aria-label="Max redemptions" className={inputClass} type="number" min={1} placeholder="Max redemptions" value={form.maxRedemptions} onChange={(e) => setForm({ ...form, maxRedemptions: Number(e.target.value) })} />
            <input className={inputClass} type="date" value={form.validFrom} onChange={(e) => setForm({ ...form, validFrom: e.target.value })} aria-label="Valid from" />
            <input className={inputClass} type="date" value={form.validUntil} onChange={(e) => setForm({ ...form, validUntil: e.target.value })} aria-label="Valid until" />
          </div>
          <input aria-label="Description (optional)" className={inputClass} placeholder="Description (optional)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <label className="flex items-center gap-2 text-xs text-nx-text"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active</label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={resetForm} className="px-4 py-2 rounded-xl border border-nx-border text-nx-text text-xs font-semibold">Cancel</button>
            <button type="button" onClick={handleSave} className={btnPrimary}><Save size={14} /> {editingId ? 'Update Coupon' : 'Create Coupon'}</button>
          </div>
        </div>
      )}

      {loading ? (
        <LoadingState label="Loading coupons..." />
      ) : coupons.length === 0 ? (
        <EmptyState title="No coupons yet" description="Create a discount code for certificate payments." />
      ) : (
        <div className="space-y-2">
          {coupons.map((c) => (
            <div key={c.id} className="p-4 rounded-2xl border border-nx-border bg-nx-surface flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-black text-nx-text font-mono">{c.code} <span className="text-cyan-300 ml-2">{c.discountType === 'PERCENT' ? `${c.discountValue}%` : `₹${c.discountValue}`}</span></p>
                <p className="text-[12px] text-nx-text0 mt-0.5">
                  {c.active ? 'Active' : 'Inactive'} · used {c.redemptionCount}/{c.maxRedemptions}
                  {c.validFrom ? ` · from ${toDateInput(c.validFrom)}` : ''}{c.validUntil ? ` · until ${toDateInput(c.validUntil)}` : ''}
                </p>
                {c.description && <p className="text-xs text-nx-text-muted mt-0.5">{c.description}</p>}
              </div>
              <div className="flex gap-1.5 shrink-0">
                <button type="button" onClick={() => openEdit(c)} className="p-2 rounded-lg border border-nx-border text-nx-text" aria-label="Edit coupon"><Edit3 size={14} /></button>
                <button type="button" onClick={() => handleDelete(c)} className="p-2 rounded-lg border border-red-500/30 text-red-400" aria-label="Delete coupon"><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminCouponsPanel;
