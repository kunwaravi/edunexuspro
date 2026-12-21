import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Save, Upload, Trash2, Loader2, User as UserIcon } from 'lucide-react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import PageContainer from '../components/layout/PageContainer';
import ProfileActivity from '../components/organisms/ProfileActivity';

interface ProfileData {
  id: number;
  email: string;
  name: string;
  fatherName?: string | null;
  collegeName?: string | null;
  branchName?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  role: string;
  points: number;
  badges: string[];
  createdAt: string;
}

const inputClass =
  'w-full px-3 py-2 rounded-xl bg-nx-bg border border-nx-border text-sm text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-cyan-500';

const Profile = () => {
  const { refreshUser } = useAuth();
  const { addToast } = useUI();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({ name: '', fatherName: '', collegeName: '', branchName: '', bio: '' });

  useEffect(() => {
    let cancelled = false;
    api.get('/profile/me')
      .then((res) => {
        if (cancelled) return;
        const p: ProfileData = res.data;
        setProfile(p);
        setForm({
          name: p.name || '',
          fatherName: p.fatherName || '',
          collegeName: p.collegeName || '',
          branchName: p.branchName || '',
          bio: p.bio || '',
        });
      })
      .catch((err) => {
        if (!cancelled) addToast(err?.response?.data?.message || 'Failed to load profile.', 'error');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [addToast]);

  const handleSave = async () => {
    if (!form.name.trim() || form.name.trim().length < 2) {
      addToast('Name must be at least 2 characters.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const res = await api.patch('/profile/me', { ...form, name: form.name.trim() });
      setProfile(res.data);
      await refreshUser();
      addToast('Profile saved.', 'success');
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatar = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const uploadRes = await api.post('/uploads', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      const res = await api.patch('/profile/me', { avatarUploadId: uploadRes.data.id });
      setProfile(res.data);
      await refreshUser();
      addToast('Avatar updated.', 'success');
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to upload avatar.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setUploading(true);
    try {
      const res = await api.patch('/profile/me', { avatarUploadId: null });
      setProfile(res.data);
      await refreshUser();
      addToast('Avatar removed.', 'success');
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to remove avatar.', 'error');
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return <PageContainer className="py-16 flex items-center justify-center text-nx-text-muted gap-2"><Loader2 className="animate-spin" size={18} /> Loading profile...</PageContainer>;
  }
  if (!profile) {
    return <PageContainer className="py-16 text-center text-sm text-red-400">Could not load profile.</PageContainer>;
  }

  const initials = (profile.name || '?').split(' ').map((n) => n[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();

  return (
    <PageContainer className="py-8 space-y-6 max-w-3xl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="text-[12px] font-bold text-cyan-400">Account</span>
          <h1 className="text-3xl font-extrabold text-nx-text mt-1">My Profile</h1>
          <p className="text-sm text-nx-text-muted">{profile.email} · {profile.points} XP · {profile.badges.length} badges</p>
        </div>
        <Link to="/settings" className="px-4 py-2 rounded-xl border border-nx-border hover:border-cyan-500 text-xs font-bold text-nx-text">
          Settings
        </Link>
      </header>

      <section className="p-6 rounded-2xl border border-nx-border bg-nx-raised flex flex-col sm:flex-row items-center gap-5">
        {profile.avatarUrl ? (
          <img src={profile.avatarUrl} alt="Profile avatar" className="w-24 h-24 rounded-2xl object-cover border border-nx-border" />
        ) : (
          <div className="w-24 h-24 rounded-2xl bg-gradient-to-tr from-indigo-500 to-blue-700 text-nx-text text-2xl font-black flex items-center justify-center">
            {initials || <UserIcon size={28} />}
          </div>
        )}
        <div className="flex-1 space-y-2 text-center sm:text-left">
          <p className="text-sm font-bold text-nx-text">{profile.name}</p>
          <p className="text-xs text-nx-text-muted">Upload a profile photo (PNG, JPG, WEBP or GIF, max 10MB).</p>
          <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
            <label className="px-3 py-2 rounded-xl bg-nx-accent hover:bg-nx-accent-strong text-nx-on-accent text-[12px] font-semibold cursor-pointer inline-flex items-center gap-1.5">
              {uploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />} Upload Avatar
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => { handleAvatar(e.target.files?.[0] || null); e.target.value = ''; }}
              />
            </label>
            {profile.avatarUrl && (
              <button type="button" onClick={handleRemoveAvatar} disabled={uploading} className="px-3 py-2 rounded-xl border border-red-500/30 text-red-400 text-[12px] font-semibold inline-flex items-center gap-1.5">
                <Trash2 size={13} /> Remove
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="p-6 rounded-2xl border border-nx-border bg-nx-raised space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="profile-name" className="block text-[12px] font-semibold text-nx-text0 mb-1">Full Name *</label>
            <input aria-label="Full Name" id="profile-name" className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={120} />
          </div>
          <div>
            <label htmlFor="profile-father" className="block text-[12px] font-semibold text-nx-text0 mb-1">Father's Name</label>
            <input aria-label="Father's Name" id="profile-father" className={inputClass} value={form.fatherName} onChange={(e) => setForm({ ...form, fatherName: e.target.value })} maxLength={120} />
          </div>
          <div>
            <label htmlFor="profile-college" className="block text-[12px] font-semibold text-nx-text0 mb-1">College</label>
            <input aria-label="College" id="profile-college" className={inputClass} value={form.collegeName} onChange={(e) => setForm({ ...form, collegeName: e.target.value })} maxLength={200} />
          </div>
          <div>
            <label htmlFor="profile-branch" className="block text-[12px] font-semibold text-nx-text0 mb-1">Branch</label>
            <input aria-label="Branch" id="profile-branch" className={inputClass} value={form.branchName} onChange={(e) => setForm({ ...form, branchName: e.target.value })} maxLength={120} />
          </div>
        </div>
        <div>
          <label htmlFor="profile-bio" className="block text-[12px] font-semibold text-nx-text0 mb-1">Bio</label>
          <textarea aria-label="Tell others about your learning journey..." id="profile-bio" rows={3} maxLength={1000} className={inputClass} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Tell others about your learning journey..." />
          <p className="text-[12px] text-nx-text0 mt-1">{form.bio.length}/1000</p>
        </div>
        <div className="flex justify-end">
          <button type="button" onClick={handleSave} disabled={saving} className="px-5 py-2.5 rounded-xl bg-nx-accent hover:bg-nx-accent-strong disabled:opacity-50 text-slate-950 text-xs font-bold inline-flex items-center gap-2">
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save Profile
          </button>
        </div>
      </section>

      <ProfileActivity />
    </PageContainer>
  );
};

export default Profile;
