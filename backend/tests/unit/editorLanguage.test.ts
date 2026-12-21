import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const nativeImport = new Function('specifier', 'return import(specifier)') as (specifier: string) => Promise<any>;

const loadHelpers = async () => {
  const file = path.resolve(__dirname, '../../../frontend/src/lib/editorLanguage.ts');
  return nativeImport(pathToFileURL(file).href) as Promise<{
    toMonacoLanguage: (v?: string | null) => string;
    toSandboxLanguage: (v?: string | null) => string;
  }>;
};

test('maps languages to Monaco ids', async () => {
  const { toMonacoLanguage } = await loadHelpers();
  assert.equal(toMonacoLanguage('C'), 'c');
  assert.equal(toMonacoLanguage('C++'), 'cpp');
  assert.equal(toMonacoLanguage('cpp'), 'cpp');
  assert.equal(toMonacoLanguage('MicroPython'), 'python');
  assert.equal(toMonacoLanguage('JavaScript'), 'javascript');
  assert.equal(toMonacoLanguage('TypeScript'), 'typescript');
  assert.equal(toMonacoLanguage('HTML'), 'html');
  assert.equal(toMonacoLanguage('CSS'), 'css');
  assert.equal(toMonacoLanguage('SQL'), 'sql');
  assert.equal(toMonacoLanguage('Java'), 'java');
  assert.equal(toMonacoLanguage(''), 'plaintext');
});

test('maps languages to sandbox runner codes', async () => {
  const { toSandboxLanguage } = await loadHelpers();
  assert.equal(toSandboxLanguage('C'), 'c');
  assert.equal(toSandboxLanguage('C++'), 'cpp');
  assert.equal(toSandboxLanguage('IoT'), 'cpp');
  assert.equal(toSandboxLanguage('MicroPython'), 'python');
  assert.equal(toSandboxLanguage('JavaScript'), 'javascript');
  assert.equal(toSandboxLanguage('unknown'), 'c');
});
