import type { ReactNode } from 'react';

interface WorkspaceLayoutProps {
  /** Left pane: lesson/challenge description & instructions. */
  instructions: ReactNode;
  /** Right pane top: editor header + editor. */
  editor: ReactNode;
  /** Right pane bottom: console / test results. */
  output: ReactNode;
  /** Optional bar rendered below the workspace. */
  footer?: ReactNode;
  className?: string;
}

/**
 * Reusable split-pane coding workspace (P3-002): two-column on desktop
 * (instructions | editor + output) and stacked on mobile. Children own their
 * internal scrolling so long instructions or outputs never push the editor away.
 */
const WorkspaceLayout = ({ instructions, editor, output, footer, className = '' }: WorkspaceLayoutProps) => {
  return (
    <div className={`rounded-2xl border border-nx-border bg-nx-bg overflow-hidden shadow-2xl ${className}`}>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section
          className="p-5 lg:max-h-[70vh] lg:overflow-y-auto border-b lg:border-b-0 lg:border-r border-nx-border bg-nx-bg"
          aria-label="Instructions"
        >
          {instructions}
        </section>
        <section className="flex flex-col min-w-0" aria-label="Code workspace">
          <div className="min-w-0">{editor}</div>
          <div className="flex-1 min-h-[180px] border-t border-nx-border bg-nx-raised" aria-label="Output and tests">
            {output}
          </div>
        </section>
      </div>
      {footer && <div className="border-t border-nx-border bg-nx-surface">{footer}</div>}
    </div>
  );
};

export default WorkspaceLayout;
