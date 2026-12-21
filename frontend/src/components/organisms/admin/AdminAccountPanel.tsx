import { useEffect, useState } from 'react';
import { KeyRound, Loader2, ShieldCheck, Save } from 'lucide-react';
import api from '../../../api';
import { useUI } from '../../../context/UIContext';

const inputClass = 'w-full px-3 py-2 rounded-xl bg-nx-bg border border-nx-border text-sm text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-cyan-500';

const AdminAccountPanel = () => {
  const { addToast } = useUI();
  const [account, setAccount] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.get('/admin/account')
      .then((res) => { if (!cancelled) setAccount(res.data); })
      .catch(() => { if (!cancelled) setAccount(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!currentPassword || !newPassword) { setError('Please fill in all password fields.'); return; }
    if (newPassword !== confirmPassword) { setError('New passwords do not match.'); return; }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/.test(newPassword)) {
      setError('New password must be at least 8 characters with uppercase, lowercase, number and special character.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/admin/account/password', { currentPassword, newPassword });
      addToast('Admin password updated successfully.', 'success');
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to change admin password.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return null;

  return (
    <section className="p-5 rounded-2xl border border-nx-border bg-nx-surface space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-nx-text flex items-center gap-2"><ShieldCheck size={16} className="text-emerald-400" /> Shared Admin Account</h3>
          <p className="text-xs text-nx-text-muted mt-0.5">Single shared admin model — no public admin registration, no second admin promotion/demotion.</p>
        </div>
        {account && (
          <span className={`px-2.5 py-1 rounded-full text-[12px] font-semibold border ${account.isSingleAdmin ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-amber-500/30 bg-amber-500/10 text-amber-300'}`}>
            {account.isSingleAdmin ? 'Single Admin OK' : `${account.adminCount} Admins`}
          </span>
        )}
      </div>
      {account?.admin && (
        <div className="grid sm:grid-cols-3 gap-2 text-xs">
          <div className="p-3 rounded-xl bg-nx-raised border border-nx-border"><span className="text-nx-text0 uppercase font-bold text-[10px] block">Admin ID</span><span className="text-nx-text font-bold">#{account.admin.id}</span></div>
          <div className="p-3 rounded-xl bg-nx-raised border border-nx-border"><span className="text-nx-text0 uppercase font-bold text-[10px] block">Email</span><span className="text-nx-text font-bold break-all">{account.admin.email}</span></div>
          <div className="p-3 rounded-xl bg-nx-raised border border-nx-border"><span className="text-nx-text0 uppercase font-bold text-[10px] block">Name</span><span className="text-nx-text font-bold">{account.admin.name}</span></div>
        </div>
      )}
      {account?.warning && (
        <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/5 text-xs text-amber-300">{account.warning}</div>
      )}
      <form onSubmit={handleChangePassword} className="space-y-2 pt-2 border-t border-nx-border">
        <h4 className="text-xs font-bold text-nx-text-muted flex items-center gap-1.5"><KeyRound size={13} /> Change Admin Password</h4>
        <div className="grid sm:grid-cols-3 gap-2">
          <input aria-label="Current password" type="password" autoComplete="current-password" className={inputClass} placeholder="Current password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          <input aria-label="New password" type="password" autoComplete="new-password" className={inputClass} placeholder="New password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          <input aria-label="Confirm new password" type="password" autoComplete="new-password" className={inputClass} placeholder="Confirm new password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
        </div>
        {error && <p role="alert" className="text-xs text-red-400 font-bold">{error}</p>}
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-nx-accent hover:bg-nx-accent-strong disabled:opacity-50 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5">
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Update Password
          </button>
        </div>
      </form>
    </section>
  );
};

export default AdminAccountPanel;
