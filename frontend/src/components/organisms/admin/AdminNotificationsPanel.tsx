import { useState } from 'react';
import { Bell, Send } from 'lucide-react';
import api from '../../../api';
import { useUI } from '../../../context/UIContext';

const inputClass = 'w-full px-3 py-2 rounded-xl bg-nx-bg border border-nx-border text-sm text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-cyan-500';

const AdminNotificationsPanel = () => {
  const { addToast } = useUI();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [link, setLink] = useState('');
  const [sendEmail, setSendEmail] = useState(false);
  const [sending, setSending] = useState(false);
  const [lastResult, setLastResult] = useState<{ recipients: number; totalUsers: number } | null>(null);

  const handleBroadcast = async () => {
    if (!title.trim() || !message.trim()) {
      addToast('Title and message are required.', 'warning');
      return;
    }
    setSending(true);
    try {
      const res = await api.post('/notifications/admin/broadcast', {
        title: title.trim(), message: message.trim(),
        link: link.trim() || undefined, sendEmail,
      });
      setLastResult({ recipients: res.data.recipients, totalUsers: res.data.totalUsers });
      addToast(`Announcement sent to ${res.data.recipients} students.`, 'success');
      setTitle(''); setMessage(''); setLink(''); setSendEmail(false);
    } catch (err: any) {
      addToast(err?.response?.data?.message || 'Failed to send announcement.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h2 className="text-lg font-extrabold text-nx-text flex items-center gap-2"><Bell size={18} /> Notifications</h2>
        <p className="text-xs text-nx-text-muted">Send an in-app announcement to all students. Email is optional and only sent when SMTP is configured and the student allows email notifications.</p>
      </div>
      {lastResult && (
        <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 text-xs text-emerald-300">
          Last broadcast delivered to {lastResult.recipients} of {lastResult.totalUsers} students.
        </div>
      )}
      <div className="p-5 rounded-2xl border border-nx-border bg-nx-surface space-y-3">
        <input aria-label="Announcement title" className={inputClass} placeholder="Announcement title *" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea aria-label="Message" className={inputClass} rows={4} placeholder="Message *" maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} />
        <input aria-label="Optional in-app link (e.g. /courses)" className={inputClass} placeholder="Optional in-app link (e.g. /courses)" value={link} onChange={(e) => setLink(e.target.value)} />
        <label className="flex items-center gap-2 text-xs text-nx-text">
          <input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} /> Also send email (respects student notification preference)
        </label>
        <div className="flex justify-end">
          <button type="button" onClick={handleBroadcast} disabled={sending} className="px-5 py-2.5 rounded-xl bg-nx-accent hover:bg-nx-accent-strong disabled:opacity-50 text-slate-950 text-xs font-bold inline-flex items-center gap-2">
            <Send size={14} /> {sending ? 'Sending...' : 'Send Announcement'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminNotificationsPanel;
