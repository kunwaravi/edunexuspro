import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const nativeImport = new Function('specifier', 'return import(specifier)') as (specifier: string) => Promise<any>;

const loadHelpers = async () => {
  const file = path.resolve(__dirname, '../../../frontend/src/lib/codeDraft.ts');
  return nativeImport(pathToFileURL(file).href);
};

const makeStorage = () => {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  };
};

test('draft save/load/clear works per key', async () => {
  const { draftKey, saveDraft, loadDraft, clearDraft } = await loadHelpers();
  const storage = makeStorage();
  const key = draftKey('challenge', 42);
  assert.equal(loadDraft(storage, key), null);
  assert.equal(saveDraft(storage, key, 'int main(){}'), true);
  assert.equal(loadDraft(storage, key), 'int main(){}');
  assert.equal(clearDraft(storage, key), true);
  assert.equal(loadDraft(storage, key), null);
});

test('draft helpers are safe when storage throws', async () => {
  const { saveDraft, loadDraft, clearDraft } = await loadHelpers();
  const broken = {
    getItem: () => { throw new Error('blocked'); },
    setItem: () => { throw new Error('blocked'); },
    removeItem: () => { throw new Error('blocked'); },
  };
  assert.equal(loadDraft(broken, 'k'), null);
  assert.equal(saveDraft(broken, 'k', 'v'), false);
  assert.equal(clearDraft(broken, 'k'), false);
});

test('hashDraftSeed is deterministic and differs for different seeds', async () => {
  const { hashDraftSeed } = await loadHelpers();
  assert.equal(hashDraftSeed('hello'), hashDraftSeed('hello'));
  assert.notEqual(hashDraftSeed('hello'), hashDraftSeed('world'));
});
