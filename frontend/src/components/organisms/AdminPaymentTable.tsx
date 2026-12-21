import React, { useState } from 'react';
import { Users, CheckCircle, Clock, XCircle, ShieldCheck, Trash2, Inbox } from 'lucide-react';
import api from '../../api';
import { useUI } from '../../context/UIContext';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../ui/Table';

interface Transaction {
  id: string;
  user: {
    id?: number;
    name: string;
    email: string;
  };
  courseId: string;
  amount: number;
  status: string;
  reference?: string;
  createdAt: string;
}

interface AdminPaymentTableProps {
  transactions: Transaction[];
  loading: boolean;
  onVerified: () => void;
}

const statusConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  VERIFIED: {
    label: 'Verified',
    color: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25',
    icon: <CheckCircle size={11} className="inline mr-1" />
  },
  INITIATED: {
    label: 'Initiated',
    color: 'bg-sky-500/10 text-sky-400 border border-sky-500/25',
    icon: <Clock size={11} className="inline mr-1" />
  },
  PENDING: {
    label: 'Awaiting Verify',
    color: 'bg-amber-500/10 text-amber-400 border border-amber-500/25',
    icon: <Clock size={11} className="inline mr-1" />
  },
  // Legacy rows created before the INITIATED→PENDING rename
  PENDING_VERIFICATION: {
    label: 'Awaiting Verify',
    color: 'bg-amber-500/10 text-amber-400 border border-amber-500/25',
    icon: <Clock size={11} className="inline mr-1" />
  },
  FAILED: {
    label: 'Failed',
    color: 'bg-red-500/10 text-red-400 border border-red-500/25',
    icon: <XCircle size={11} className="inline mr-1" />
  },
  SUCCESS: {
    label: 'Success',
    color: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25',
    icon: <CheckCircle size={11} className="inline mr-1" />
  }
};

const AdminPaymentTable: React.FC<AdminPaymentTableProps> = ({ transactions, loading, onVerified }) => {
  const { confirmDialog, addToast } = useUI();
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleVerify = async (paymentId: string, studentName: string) => {
    const ok = await confirmDialog({
      title: 'Verify payment?',
      message: `Verify payment for "${studentName}"? This will unlock their certificate.`,
      confirmLabel: 'Verify',
    });
    if (!ok) return;

    setVerifyingId(paymentId);
    try {
      await api.post(`/payments/admin/verify/${paymentId}`);
      addToast(`Payment verified! ${studentName}'s certificate is now unlocked.`, 'success');
      onVerified();
    } catch (err: any) {
      console.error('Failed to verify payment:', err);
      addToast(err.response?.data?.message || 'Failed to verify payment. Please try again.', 'error');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleFail = async (paymentId: string, studentName: string) => {
    const ok = await confirmDialog({
      title: 'Mark payment as failed?',
      message: `Mark the payment for "${studentName}" as failed? They will be able to retry payment.`,
      confirmLabel: 'Mark Failed',
      danger: true,
    });
    if (!ok) return;

    setDeletingId(paymentId);
    try {
      await api.post(`/payments/admin/fail/${paymentId}`);
      addToast(`Payment for ${studentName} marked as failed.`, 'success');
      onVerified();
    } catch (err: any) {
      console.error('Failed to mark payment as failed:', err);
      addToast(err.response?.data?.message || 'Failed to update payment. Please try again.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDelete = async (paymentId: string, studentName: string) => {
    const ok = await confirmDialog({
      title: 'Delete payment record?',
      message: `Are you sure you want to permanently delete the payment record for "${studentName}"? This cannot be undone.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;

    setDeletingId(paymentId);
    try {
      await api.delete(`/payments/admin/${paymentId}`);
      addToast(`Payment record for ${studentName} deleted.`, 'success');
      onVerified();
    } catch (err: any) {
      console.error('Failed to delete payment:', err);
      addToast(err.response?.data?.message || 'Failed to delete payment. Please try again.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  // Awaiting-verify rows are PENDING (new) or PENDING_VERIFICATION (legacy).
  const pendingCount = transactions.filter(t => t.status === 'PENDING' || t.status === 'PENDING_VERIFICATION').length;

  return (
    <div className="bg-nx-surface border border-nx-border rounded-2xl p-6 space-y-4">
      <div className="flex justify-between items-center pb-2 border-b border-nx-border">
        <h3 className="text-base font-bold text-nx-text tracking-wider flex items-center gap-2">
          <Users size={18} className="text-cyan-400" /> Student Payment Verification
        </h3>
        <div className="flex items-center gap-2">
          {pendingCount > 0 && (
            <span className="text-[12px] bg-amber-500/10 border border-amber-500/30 px-3 py-1 rounded-full text-amber-400 font-bold animate-pulse">
              {pendingCount} Awaiting Verification
            </span>
          )}
          <span className="text-[12px] bg-nx-surface border border-nx-border px-3 py-1 rounded-full text-nx-text-muted font-bold">
            {transactions.length} Total Records
          </span>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-nx-text0 font-semibold text-sm">Fetching payment records...</div>
      ) : transactions.length === 0 ? (
        <div className="py-12 text-center space-y-2">
          <Inbox size={28} className="mx-auto text-slate-700" />
          <p className="text-nx-text0 text-xs font-bold">No payment records found.</p>
          <p className="text-[12px] text-nx-text-subtle">New student enrollments will appear here for verification.</p>
        </div>
      ) : (
        <Table className="text-xs min-w-[900px]">
          <TableHeader>
            <TableRow className="border-b border-nx-border text-nx-text-muted uppercase font-black tracking-wider">
              <TableHead className="py-3 px-4">Transaction ID</TableHead>
              <TableHead className="py-3 px-4">Student</TableHead>
              <TableHead className="py-3 px-4">Course</TableHead>
              <TableHead className="py-3 px-4">Amount</TableHead>
              <TableHead className="py-3 px-4">Status</TableHead>
              <TableHead className="py-3 px-4">UPI Reference</TableHead>
              <TableHead className="py-3 px-4">Date</TableHead>
              <TableHead className="py-3 px-4 text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-nx-border">
              {transactions.map((t, idx) => {
                const cfg = statusConfig[t.status] || statusConfig['PENDING'];
                const isAwaitingVerify = t.status === 'PENDING' || t.status === 'PENDING_VERIFICATION';
                const isVerifying = verifyingId === t.id;
                const isDeleting = deletingId === t.id;

                return (
                  <TableRow key={idx} className={`hover:bg-nx-surface text-nx-text transition ${isAwaitingVerify ? 'bg-amber-500/3' : ''}`}>
                    <TableCell className="py-3.5 px-4 font-mono text-[12px] text-cyan-400 max-w-[120px] truncate">{t.id}</TableCell>
                    <TableCell className="py-3.5 px-4">
                      <div className="font-bold text-nx-text">{t.user?.name}</div>
                      <div className="text-[12px] text-nx-text0 font-mono">{t.user?.email}</div>
                    </TableCell>
                    <TableCell className="py-3.5 px-4 font-semibold">{t.courseId}</TableCell>
                    <TableCell className="py-3.5 px-4 text-emerald-400 font-black">₹{t.amount}</TableCell>
                    <TableCell className="py-3.5 px-4">
                      <span className={`px-2 py-0.5 rounded text-[12px] font-semibold ${cfg.color}`}>
                        {cfg.icon}{cfg.label}
                      </span>
                    </TableCell>
                    <TableCell className="py-3.5 px-4 font-mono text-nx-text-muted text-[12px]">{t.reference || '—'}</TableCell>
                    <TableCell className="py-3.5 px-4 text-nx-text0 font-mono">{new Date(t.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell className="py-3.5 px-4 text-right align-middle">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                      {isAwaitingVerify ? (
                        <>
                          <button type="button"
                            onClick={() => handleVerify(t.id, t.user?.name)}
                            disabled={isVerifying || isDeleting}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 hover:border-emerald-500/60 text-emerald-400 rounded-lg text-[12px] font-semibold transition active:scale-95 disabled:opacity-50"
                          >
                            <ShieldCheck size={12} />
                            {isVerifying ? 'Verifying...' : 'Verify Now'}
                          </button>
                          <button type="button"
                            onClick={() => handleFail(t.id, t.user?.name)}
                            disabled={isVerifying || isDeleting}
                            className="p-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 hover:border-red-500/50 text-red-400 rounded-lg transition active:scale-95 disabled:opacity-50"
                            title="Mark as Failed"
                            aria-label="Mark payment as failed"
                          >
                            <XCircle size={14} />
                          </button>
                          <button type="button"
                            onClick={() => handleDelete(t.id, t.user?.name)}
                            disabled={isVerifying || isDeleting}
                            className="p-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 hover:border-red-500/50 text-red-400 rounded-lg transition active:scale-95 disabled:opacity-50"
                            title="Delete Request"
                            aria-label="Delete payment record"
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      ) : t.status === 'VERIFIED' || t.status === 'SUCCESS' ? (
                        t.user?.id ? (
                          <a
                            href={`/certificate?courseId=${encodeURIComponent(t.courseId)}&userId=${t.user.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 hover:border-cyan-500/50 text-cyan-400 rounded-lg text-[12px] font-semibold transition"
                          >
                            View Certificate
                          </a>
                        ) : (
                          <span className="text-nx-text-subtle font-semibold">N/A</span>
                        )
                      ) : (
                        <>
                          {t.status === 'INITIATED' && (
                            <button type="button"
                              onClick={() => handleFail(t.id, t.user?.name)}
                              disabled={isVerifying || isDeleting}
                              className="p-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 hover:border-red-500/50 text-red-400 rounded-lg transition active:scale-95 disabled:opacity-50"
                              title="Mark as Failed"
                              aria-label="Mark payment as failed"
                            >
                              <XCircle size={14} />
                            </button>
                          )}
                          <button type="button"
                            onClick={() => handleDelete(t.id, t.user?.name)}
                            disabled={isVerifying || isDeleting}
                            className="p-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 hover:border-red-500/50 text-red-400 rounded-lg transition active:scale-95 disabled:opacity-50"
                            title="Delete Request"
                            aria-label="Delete payment record"
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
      )}
    </div>
  );
};

export default AdminPaymentTable;
