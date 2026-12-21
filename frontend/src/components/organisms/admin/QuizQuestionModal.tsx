import React from 'react';
import { Award } from 'lucide-react';
import Dialog from '../../atoms/Dialog';

export interface QuizQuestion {
  id?: number;
  text: string;
  options: string[];
  correctAnswer: string;
}

interface QuizQuestionModalProps {
  /** Non-null while the editor is open; the dialog is closed when null. */
  quiz: QuizQuestion | null;
  isNew: boolean;
  onClose: () => void;
  /** Receives the whole next question — the editor never mutates in place. */
  onChange: (quiz: QuizQuestion) => void;
  onSave: () => void;
}

/** Phase 16: the quiz question CRUD modal, lifted out of AdminDashboard verbatim. */
const QuizQuestionModal: React.FC<QuizQuestionModalProps> = ({
  quiz,
  isNew,
  onClose,
  onChange,
  onSave,
}) => (
  <Dialog
    open={!!quiz}
    onClose={onClose}
    closeOnBackdrop={false}
    title={isNew ? 'Create Quiz Question' : 'Modify Quiz Question'}
    size="lg"
    backdropClassName="bg-black/90 backdrop-blur-md"
    className="bg-nx-bg border-nx-border rounded-2xl p-6 text-left space-y-5"
  >
    {quiz && (
    <>
    <div className="flex items-center gap-2 text-yellow-400 pb-2 border-b border-nx-border">
      <Award size={18} />
      <h3 className="text-sm font-extrabold tracking-wider">
        {isNew ? 'Create Quiz Question' : 'Modify Quiz Question'}
      </h3>
    </div>

          <div className="space-y-4">

            {/* Question Text */}
            <div className="space-y-1">
              <label className="text-[12px] uppercase font-bold text-nx-text-muted">Question Statement</label>
              <input aria-label="e.g. Which keyword stops switch fall-through in C?"
                type="text"
                required
                data-dialog-autofocus
                placeholder="e.g. Which keyword stops switch fall-through in C?"
                value={quiz.text}
                onChange={(e) => onChange({ ...quiz, text: e.target.value })}
                className="w-full bg-nx-surface border border-nx-border rounded-xl px-4 py-2.5 text-xs text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-cyan-500 transition"
              />
            </div>

            {/* Multiple choice Options */}
            <div className="space-y-2">
              <label className="text-[12px] uppercase font-bold text-nx-text-muted block mb-1">Answer Options</label>
              {quiz.options.map((opt, oIdx) => (
                <div key={oIdx} className="flex gap-2 items-center">
                  <span className="text-[12px] font-black text-nx-text-subtle w-4 font-mono">[{String.fromCharCode(65 + oIdx)}]</span>
                  <input aria-label="Option  text"
                    type="text"
                    required
                    placeholder={`Option ${String.fromCharCode(65 + oIdx)} text`}
                    value={opt}
                    onChange={(e) => {
                      const newOpts = [...quiz.options];
                      newOpts[oIdx] = e.target.value;
                      onChange({ ...quiz, options: newOpts });
                    }}
                    className="flex-1 bg-nx-surface border border-nx-border rounded-xl px-3 py-2 text-xs text-nx-text focus:outline-none focus:border-cyan-500 transition"
                  />
                </div>
              ))}
            </div>

            {/* Correct Answer */}
            <div className="space-y-1">
              <label className="text-[12px] uppercase font-bold text-nx-text-muted">Correct Answer (Must match correct Option string exactly)</label>
              <input aria-label="e.g. break"
                type="text"
                required
                placeholder="e.g. break"
                value={quiz.correctAnswer}
                onChange={(e) => onChange({ ...quiz, correctAnswer: e.target.value })}
                className="w-full bg-nx-surface border border-nx-border rounded-xl px-4 py-2.5 text-xs text-emerald-400 placeholder:text-nx-text-subtle focus:outline-none focus:border-emerald-500 transition font-mono font-bold"
              />
            </div>

          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-nx-border">
            <button type="button"
              onClick={onClose}
              className="px-4 py-2 border border-nx-border hover:border-nx-border-strong text-nx-text-muted hover:text-nx-text rounded-xl text-xs font-semibold transition"
            >
              Discard
            </button>
            <button type="button"
              onClick={onSave}
              className="px-6 py-2 bg-gradient-to-r from-yellow-500 to-amber-600 hover:from-yellow-600 hover:to-amber-700 text-slate-950 rounded-xl text-xs font-semibold transition-all shadow-md active:scale-[0.98]"
            >
              Commit Question
            </button>
          </div>
    </>
    )}
  </Dialog>
);

export default QuizQuestionModal;
