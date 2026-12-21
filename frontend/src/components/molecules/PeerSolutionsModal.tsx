import React, { useEffect, useState } from 'react';
import { Users, X, ExternalLink, GitBranch, FileText, Eye, Share2, Check } from 'lucide-react';
import Spinner from '../atoms/Spinner';
import Dialog from '../atoms/Dialog';

/**
 * Peer Solution Viewer (issue #75) — EduNexus community solutions modal.
 * Shows peers' approved submissions for an assignment/project with NO PII
 * (only name + avatar), plus a privacy opt-out toggle for the viewer's own solution.
 */

interface PeerSolutionsModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  type: 'assignment' | 'project';
  fetchSolutions: () => Promise<any[]>;
  myShareEnabled: boolean;
  onToggleShare: (enabled: boolean) => Promise<void>;
}

const PeerSolutionsModal: React.FC<PeerSolutionsModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  type,
  fetchSolutions,
  myShareEnabled,
  onToggleShare,
}) => {
  const [solutions, setSolutions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [shareOn, setShareOn] = useState(myShareEnabled);
  const [togglingShare, setTogglingShare] = useState(false);

  useEffect(() => {
    if (!open) return;
    setShareOn(myShareEnabled);
    setLoading(true);
    setError(null);
    fetchSolutions()
      .then((list) => setSolutions(list || []))
      .catch((err: any) => setError(err.response?.data?.message || 'Could not load peer solutions.'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleToggleShare = async () => {
    setTogglingShare(true);
    try {
      const next = !shareOn;
      await onToggleShare(next);
      setShareOn(next);
    } catch {
      setError('Could not update privacy setting.');
    } finally {
      setTogglingShare(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      size="xl"
      backdropClassName="bg-black"
      backdropOpacity={0.6}
      className="bg-nx-surface border-nx-border rounded-2xl"
    >
      {/* Header */}
              <div className="px-5 py-4 border-b border-nx-border flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-purple-500/15 text-purple-400">
                    <Users size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-nx-text">{title}</h3>
                    {subtitle && <p className="text-[12px] font-bold text-nx-text0 uppercase tracking-wider">{subtitle}</p>}
                  </div>
                </div>
                <button type="button" onClick={onClose} aria-label="Close peer solutions" className="p-2 rounded-lg hover:bg-nx-raised text-nx-text-muted hover:text-nx-text transition-colors">
                  <X size={18} />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {loading && (
                  <div className="flex justify-center py-12">
                    <Spinner size="md" />
                  </div>
                )}

                {!loading && error && (
                  <div className="p-4 rounded-xl border border-red-500/30 bg-red-500/10 text-red-300 text-xs font-bold text-center">
                    {error}
                  </div>
                )}

                {!loading && !error && solutions.length === 0 && (
                  <div className="p-8 text-center space-y-2">
                    <div className="mx-auto w-12 h-12 rounded-full bg-nx-raised flex items-center justify-center text-nx-text0">
                      <Eye size={20} />
                    </div>
                    <p className="text-sm font-bold text-nx-text">No peer solutions yet</p>
                    <p className="text-[12px] text-nx-text0 font-bold">Be the first to get yours approved and shared here.</p>
                  </div>
                )}

                {!loading && !error && solutions.map((s) => (
                  <div key={s.id} className="border border-nx-border rounded-xl bg-nx-surface overflow-hidden">
                    {/* Card header */}
                    <button type="button"
                      onClick={() => setExpandedId(expandedId === s.id ? null : s.id)}
                      className="w-full p-4 flex items-center gap-3 text-left hover:bg-nx-surface transition-colors"
                    >
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-fuchsia-500 flex items-center justify-center text-nx-text text-xs font-black shrink-0 overflow-hidden">
                        {s.user.avatarUrl ? (
                          <img src={s.user.avatarUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          (s.user.name || 'S')[0].toUpperCase()
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-extrabold text-nx-text truncate">{s.user.name || 'Anonymous Learner'}</p>
                        <p className="text-[12px] font-bold text-nx-text0 uppercase tracking-wider">
                          {type === 'assignment' ? s.fileName : s.title} · {new Date(s.submittedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="text-[12px] font-black text-purple-400 uppercase tracking-widest shrink-0">View</span>
                    </button>

                    {/* Expanded detail */}
                    {expandedId === s.id && (
                      <div className="px-4 pb-4 pt-1 border-t border-nx-border space-y-2.5">
                        {type === 'project' && (
                          <>
                            {s.description && (
                              <p className="text-[12px] text-nx-text-muted leading-relaxed">{s.description}</p>
                            )}
                            <div className="flex flex-wrap gap-2">
                              <a href={s.sourceCodeUrl} target="_blank" rel="noopener noreferrer"
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[12px] font-semibold hover:bg-emerald-500/20 transition-colors">
                                <GitBranch size={12} /> Source Code
                              </a>
                              <a href={s.reportUrl} target="_blank" rel="noopener noreferrer"
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-300 text-[12px] font-semibold hover:bg-blue-500/20 transition-colors">
                                <FileText size={12} /> Report
                              </a>
                              {s.githubUrl && (
                                <a href={s.githubUrl} target="_blank" rel="noopener noreferrer"
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-nx-raised border border-nx-border text-nx-text text-[12px] font-semibold hover:bg-nx-raised transition-colors">
                                  <ExternalLink size={12} /> Repo
                                </a>
                              )}
                            </div>
                          </>
                        )}
                        {type === 'assignment' && (
                          <a href={s.fileUrl} target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-purple-500/10 border border-purple-500/30 text-purple-300 text-[12px] font-bold hover:bg-purple-500/20 transition-colors w-fit">
                            <FileText size={14} /> Open {s.fileName}
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Footer: privacy opt-out (#81, showcase §06 custom checkbox) */}
              <div className="px-5 py-4 border-t border-nx-border flex items-center justify-between gap-3 shrink-0">
                <button type="button"
                  onClick={handleToggleShare}
                  disabled={togglingShare}
                  className="flex items-center gap-2.5 cursor-pointer select-none disabled:opacity-60 disabled:cursor-wait"
                  aria-pressed={shareOn}
                >
                  <span className={`w-4 h-4 rounded-md flex items-center justify-center border transition-colors ${
                    shareOn ? 'bg-purple-500 border-purple-500 text-slate-950' : 'bg-nx-raised border-nx-border'
                  }`}>
                    {shareOn && <Check size={12} strokeWidth={4} />}
                  </span>
                  <span className="text-[12px] font-bold text-nx-text">
                    Share my solution with peers
                  </span>
                </button>
                <span className="flex items-center gap-1.5 text-[12px] font-bold text-nx-text0 uppercase tracking-wider">
                  <Share2 size={11} /> Privacy respected · no email/phone shown
                </span>
              </div>
    </Dialog>
  );
};

export default PeerSolutionsModal;
