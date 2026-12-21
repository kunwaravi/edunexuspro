import { lazy, Suspense } from 'react';
import type { CodeEditorProps } from './MonacoEditor';

export type { CodeEditorProps };

// P6-005 — Monaco is heavy, so the implementation lives in MonacoEditor.tsx and
// is loaded on demand only when an editor actually renders. Pages can import
// CodeEditor as usual without pulling Monaco into their route chunk.
const MonacoEditor = lazy(() => import('./MonacoEditor'));

const LoadingEditor = ({ className = '' }: { className?: string }) => (
  <div className={`flex h-64 items-center justify-center rounded-nx-card border border-nx-border bg-nx-bg text-xs text-nx-text-muted ${className}`}>
    Loading code editor…
  </div>
);

const CodeEditor = (props: CodeEditorProps) => (
  <Suspense fallback={<LoadingEditor className={props.className} />}>
    <MonacoEditor {...props} />
  </Suspense>
);

export default CodeEditor;
