/** Map frontend/sandbox language labels to Monaco language ids (P3-001). */
export type EditorLanguage =
  | 'c'
  | 'cpp'
  | 'python'
  | 'javascript'
  | 'typescript'
  | 'html'
  | 'css'
  | 'sql'
  | 'java'
  | 'json'
  | 'markdown'
  | 'plaintext';

export const toMonacoLanguage = (label?: string | null): EditorLanguage => {
  const l = String(label || '').toLowerCase().trim();
  if (!l) return 'plaintext';
  if (l.includes('cpp') || l.includes('c++') || l.includes('iot') || l.includes('embedded-c') || l.includes('embedded c')) return 'cpp';
  if (l === 'c' || l.includes('systems programming')) return 'c';
  if (l.includes('python') || l.includes('micropython')) return 'python';
  if (l.includes('typescript') || l === 'ts') return 'typescript';
  if (l.includes('javascript') || l === 'js' || l.includes('node')) return 'javascript';
  if (l.includes('html')) return 'html';
  if (l.includes('css')) return 'css';
  if (l.includes('sql') || l.includes('database')) return 'sql';
  if (l.includes('java') && !l.includes('javascript')) return 'java';
  if (l.includes('json')) return 'json';
  if (l.includes('markdown') || l === 'md') return 'markdown';
  return 'plaintext';
};

/** Map editor/challenge language labels to backend sandbox runner codes (issue #71). */
export const toSandboxLanguage = (label?: string | null): string => {
  const l = String(label || '').toLowerCase().trim();
  if (l.includes('cpp') || l.includes('c++') || l.includes('iot')) return 'cpp';
  if (l === 'c') return 'c';
  if (l.includes('python') || l.includes('micropython')) return 'python';
  if (l.includes('js') || l.includes('javascript')) return 'javascript';
  return 'c';
};
