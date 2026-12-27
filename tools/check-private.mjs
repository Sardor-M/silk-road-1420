/**
 * Fails if a file that is about to be published holds an e-mail address, a home folder, a key, or is too large.
 *   node tools/check-private.mjs [folder]      the files git tracks, or every file where there is no repository yet
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// GitHub refuses files above 100 MB and keeps every version for ever; the largest file of the site is under 7 MB
const LARGEST_MB = 12;
const SKIPPED = new Set(['.git', 'node_modules', 'dist', 'shots', '.cache', '__pycache__', 'references']);
const BINARY = /\.(bin|glbz?|jpe?g|mp3|png|webp|woff2?|ico)$/i;

/** An address at one of these is an example, or a name such as picture@2x.png. */
const HARMLESS = /@(example\.(com|org|net)|users\.noreply\.github\.com)$|\.(js|mjs|css|json|jpe?g|png|webp|svg|md)$/i;
const MAIL = /[\w.+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}/gi;

/** Looked for in every file, pictures and models too, because programs like to write such things into them. */
const SECRETS = {
  'home folder': /(\/Users\/|\/home\/|[A-Z]:\\Users\\)[a-z][\w.-]+/g,
  'temporary folder': /\/private\/(tmp|var)\/[\w.-]+|\/var\/folders\/\w+/g,
  'private key': /-----BEGIN [A-Z ]*PRIVATE KEY-----/g,
  'Anthropic key': /\bsk-ant-[\w-]{20,}/g,
  'GitHub token': /\b(gh[oprsu]_[A-Za-z0-9]{36,}|github_pat_\w{40,})/g,
  'npm token': /\bnpm_[A-Za-z0-9]{36}\b/g,
  'AWS key': /\b(AKIA|ASIA)[A-Z0-9]{16}\b/g,
  'Google key': /\bAIza[\w-]{35}\b/g,
  'Slack token': /\bxox[abprs]-[\w-]{10,}/g,
  'web token': /\beyJ[\w-]{15,}\.eyJ[\w-]{15,}\.[\w-]{20,}/g,
};

const folder = process.argv[2] ?? '.';

function everyFile(inside = '') {
  return readdirSync(join(folder, inside), { withFileTypes: true }).flatMap((entry) => {
    if (SKIPPED.has(entry.name)) return [];
    const path = join(inside, entry.name);
    return entry.isDirectory() ? everyFile(path) : entry.isFile() ? [path] : [];
  });
}
const tracked = () =>
  execFileSync('git', ['-C', folder, 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1e8 }).split('\0').filter(Boolean);

const files = existsSync(join(folder, '.git')) ? tracked().filter((file) => existsSync(join(folder, file))) : everyFile();
const problems = [];

for (const file of files) {
  const size = statSync(join(folder, file)).size / 1e6;
  if (size > LARGEST_MB) problems.push(`${file}: ${size.toFixed(1)} MB, more than ${LARGEST_MB} MB`);
  const text = readFileSync(join(folder, file), BINARY.test(file) ? 'latin1' : 'utf8');
  const lineOf = (index) => (BINARY.test(file) ? '' : `:${text.slice(0, index).split('\n').length}`);
  // the find itself stays unprinted: the logs of a public repository are public too
  for (const [what, pattern] of Object.entries(SECRETS)) {
    for (const { index } of text.matchAll(pattern)) problems.push(`${file}${lineOf(index)}: ${what}`);
  }
  if (BINARY.test(file)) continue;
  for (const { 0: address, index } of text.matchAll(MAIL)) {
    if (!HARMLESS.test(address)) problems.push(`${file}${lineOf(index)}: e-mail address`);
  }
}

console.log(problems.length ? problems.join('\n') : `${files.length} files, nothing private in them`);
if (problems.length || !files.length) process.exitCode = 1;
