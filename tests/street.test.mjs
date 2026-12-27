import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

test('nothing stands in the way in the bazaar street', () => {
  const report = execFileSync(process.execPath, ['tools/bazaar/check.mjs'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
  assert.match(report, /\bbad: 0\b/, report.slice(0, 2000));
});
