import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// The README closes with who maintains Company Brain, the credit to the original project, and the
// license. The MIT license requires the original copyright notice to stay in every copy.
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const README = readFileSync(join(ROOT, 'README.md'), 'utf8');
const lines = README.replace(/\n+$/, '').split('\n');

test('the README ends with the License section', () => {
  const n = lines.length;
  assert.equal(lines[n - 1], 'MIT. See [LICENSE](LICENSE).');
  assert.equal(lines[n - 3], '## License');
});

test('the credits name IRREVER3NT and the original author, and LICENSE keeps the original notice', () => {
  const credits = README.split('## Credits')[1] ?? '';
  assert.match(credits, /IRREVER3NT/);
  assert.match(credits, /rsc-harness[\s\S]*Eric Risco[\s\S]*MIT/);
  assert.match(readFileSync(join(ROOT, 'LICENSE'), 'utf8'), /Copyright \(c\) 2026 Eric Risco/);
});
