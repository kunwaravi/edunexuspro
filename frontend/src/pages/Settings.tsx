import { useEffect, useState } from 'react';
import BackButton from '../components/atoms/BackButton';
import { Bell, KeyRound, Loader2, Save } from 'lucide-react';
import api from '../api';
import { useUI } from '../context/UIContext';
import PageContainer from '../components/layout/PageContainer';

const inputClass =
  'w-full px-3 py-2 rounded-xl bg-nx-bg border border-nx-border text-sm text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-cyan-500';

const Settings = () => {
  const { addToast } = useUI();
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [savingPref, setSavingPref] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.get('/profile/me')
      .then((res) => {
        if (!cancelled) setEmailNotificationsEnabled(res.data?.emailNotificationsEnabled !== false);
      })
      .catch(() => { /* non-critical */ })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const handleTogglePref = async () => {
    const next = !emailNotificationsEnabled;
    setSavingPref(true);
    try {
      await api.patch('/profile/me', { emailNotificationsEnabled: next });
      setEmailNotificationsEnabled(next);
      addToast(next ? 'Email notifications enabled.' : 'Email notifications disabled.', 'success');
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to update preference.', 'error');
    } finally {
      setSavingPref(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    if (!currentPassword || !newPassword) {
      setPasswordError('Please fill in all password fields.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/.test(newPassword)) {
      setPasswordError('New password must be at least 8 characters with uppercase, lowercase, number and special character.');
      return;
    }
    setChangingPassword(true);
    try {
      await api.post('/profile/change-password', { currentPassword, newPassword });
      addToast('Password updated successfully.', 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPasswordError(err?.response?.data?.message || 'Failed to change password.');
    } finally {
      setChangingPassword(false);
    }
  };

  if (loading) {
    return <PageContainer className="py-16 flex items-center justify-center text-nx-text-muted gap-2"><Loader2 className="animate-spin" size={18} /> Loading settings...</PageContainer>;
  }

  return (
    <PageContainer className="py-8 space-y-6 max-w-2xl">
      <BackButton />
      <header>
        <span className="text-[12px] font-bold text-cyan-400">Account</span>
        <h1 className="text-3xl font-extrabold text-nx-text mt-1">Settings</h1>
      </header>

      <section className="p-5 rounded-2xl border border-nx-border bg-nx-raised space-y-3">
        <h2 className="text-sm font-extrabold text-nx-text flex items-center gap-2"><Bell size={16} className="text-amber-400" /> Notifications</h2>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-nx-text">Email notifications</p>
            <p className="text-xs text-nx-text-muted">Receive email updates for payments, reviews and certificates. In-app notifications stay enabled.</p>
          </div>
          <button type="button"
            onClick={handleTogglePref}
            disabled={savingPref}
            role="switch"
            aria-checked={emailNotificationsEnabled}
            aria-label="Toggle email notifications"
            className={`relative w-12 h-6 rounded-full transition-colors shrink-0 ${emailNotificationsEnabled ? 'bg-emerald-500' : 'bg-nx-raised'}`}
          >
            <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform ${emailNotificationsEnabled ? 'translate-x-6' : 'translate-x-0.5'}`} />
          </button>
        </div>
      </section>

      <section className="p-5 rounded-2xl border border-nx-border bg-nx-raised space-y-3">
        <h2 className="text-sm font-extrabold text-nx-text flex items-center gap-2"><KeyRound size={16} className="text-cyan-400" /> Change Password</h2>
        <form onSubmit={handleChangePassword} className="space-y-3">
          <div>
            <label htmlFor="current-password" className="block text-[12px] font-semibold text-nx-text0 mb-1">Current Password</label>
            <input aria-label="Current Password" id="current-password" type="password" autoComplete="current-password" className={inputClass} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </div>
          <div>
            <label htmlFor="new-password" className="block text-[12px] font-semibold text-nx-text0 mb-1">New Password</label>
            <input aria-label="New Password" id="new-password" type="password" autoComplete="new-password" className={inputClass} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            <p className="text-[12px] text-nx-text0 mt-1">Min 8 chars with uppercase, lowercase, number & special character.</p>
          </div>
          <div>
            <label htmlFor="confirm-password" className="block text-[12px] font-semibold text-nx-text0 mb-1">Confirm New Password</label>
            <input aria-label="Confirm New Password" id="confirm-password" type="password" autoComplete="new-password" className={inputClass} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </div>
          {passwordError && <p role="alert" className="text-xs text-red-400 font-bold">{passwordError}</p>}
          <div className="flex justify-end">
            <button type="submit" disabled={changingPassword} className="px-5 py-2.5 rounded-xl bg-nx-accent hover:bg-nx-accent-strong disabled:opacity-50 text-slate-950 text-xs font-bold inline-flex items-center gap-2">
              {changingPassword ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Update Password
            </button>
          </div>
        </form>
      </section>
    </PageContainer>
  );
};

export default Settings;
