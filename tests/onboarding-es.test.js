// The Spanish path a person sees at a terminal: from the home folder to an installed project, without
// typing a flag or a `cd`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { folderFor, prefersSpanish } from '../scripts/lib/onboarding-es.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CLI = join(ROOT, 'scripts', 'rsc.js');
const hasPython = spawnSync('python3', ['-c', 'import pty'], { encoding: 'utf8' }).status === 0;
const skip = !hasPython && 'python3 with pty is not available';

function talk(home, steps, extra = {}) {
  const env = { ...process.env, HOME: home, USERPROFILE: home, LC_ALL: 'es_ES.UTF-8', PTY_STEPS: JSON.stringify(steps), ...extra };
  for (const name of ['CLAUDECODE', 'CODEX_SANDBOX', 'GEMINI_CLI', 'CURSOR_AGENT', 'RSC_AGENT']) if (!(name in extra)) delete env[name];
  const r = spawnSync('python3', [join(ROOT, 'tests', 'helpers', 'pty-run.py'), process.execPath, CLI], { cwd: home, encoding: 'utf8', env, timeout: 90000 });
  return r.stdout.replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '').replace(/\r/g, '');
}
const newHome = () => realpathSync(mkdtempSync(join(tmpdir(), 'cb-es-')));
const QUESTIONS = [['hable?', '\r'], ['vas a usar?', '\r'], ['quieres conseguir?', 'Responder mejor a los clientes\r'], ['asistente usas?', '\r']];

test('Spanish is chosen by the terminal first and by the system when the terminal says nothing', () => {
  assert.equal(prefersSpanish({ LANG: 'es_ES.UTF-8' }, 'en-US'), true);
  assert.equal(prefersSpanish({ LANG: 'en_US.UTF-8' }, 'es-ES'), false);
  assert.equal(prefersSpanish({ LC_ALL: 'en_GB.UTF-8', LANG: 'es_ES.UTF-8' }, 'es-ES'), false);
  assert.equal(prefersSpanish({}, 'es-ES'), true, 'Windows sets no LANG');
  assert.equal(prefersSpanish({ LANG: 'C.UTF-8' }, 'en-US'), false);
});

test('the home folder is never equipped itself; any other folder is used as it is', () => {
  assert.equal(folderFor('/home/ana', '/home/ana'), join('/home/ana', 'company-brain'));
  assert.equal(folderFor('/home/ana/tienda', '/home/ana'), '/home/ana/tienda');
});

test('from the home folder, four answers and a yes install the project', { skip }, () => {
  const home = newHome();
  const out = talk(home, [...QUESTIONS, ['Lo instalo?', '\r']]);
  const folder = join(home, 'company-brain');
  assert.match(out, /Esto es lo que voy a hacer:/, out);
  assert.match(out, /¡Listo! Company Brain está instalado\./, out);
  assert.ok(out.includes(`en esta carpeta: ${folder}`), out);
  assert.doesNotMatch(out, /RSC_ONBOARDING|enter select|Which assistants/);
  const manifest = JSON.parse(readFileSync(join(folder, '.rsc.json'), 'utf8'));
  assert.equal(manifest.onboarding.plan.record.goal, 'Responder mejor a los clientes');
  assert.ok(!existsSync(join(home, '.rsc.json')), 'nothing lands in the home folder itself');
  assert.match(talk(home, []), /ya está instalado en esta carpeta/, 'a second run says so and changes nothing');
});

test('the complete plan can be read before accepting, and no installs nothing', { skip }, () => {
  const home = newHome();
  const out = talk(home, [...QUESTIONS, ['Lo instalo?', '\x1b[B\r'], ['Lo instalo?', '\x1b[B\r']]);
  assert.match(out, /Selected:\n {2}\+ /, out);
  assert.match(out, /Cancelado\. No he instalado nada\./, out);
  assert.ok(!existsSync(join(home, 'company-brain', '.rsc.json')));
});

test('an agent driving a terminal still gets the agent protocol', { skip }, () => {
  const home = newHome();
  const out = talk(home, [['How should I talk to you?', '\x1b']], { CLAUDECODE: '1' });
  assert.doesNotMatch(out, /Esto es lo que voy a hacer|¿Cómo prefieres/, out);
  assert.ok(!existsSync(join(home, 'company-brain')));
});
