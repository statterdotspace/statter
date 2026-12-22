import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const HEADER = '// SPDX-License-Identifier: LicenseRef-Statter-Proprietary';
const IGNORED = new Set(['node_modules', 'dist', '.next', '.turbo', '.git']);
const root = process.cwd();

const missing = [];
const leaked = [];
const badImports = [];
const badInternalImports = [];
// Hard backstop for the ESLint rule (eslint-plugin-only-warn downgrades it to a warning).
const IMPORT_RE = /from\s+['"][^'"]*\/proprietary(\/[^'"]*)?['"]|import\s+['"][^'"]*\/proprietary(\/[^'"]*)?['"]/;
// proprietary/ slices may only import downwards (@/entities, @/shared, @/proprietary/...), never core features/widgets.
const WEB_CORE_UPWARD_RE = /from\s+['"]@\/(features|widgets)(\/[^'"]*)?['"]|import\s+['"]@\/(features|widgets)(\/[^'"]*)?['"]/;
const API_APP_MODULE_RE = /from\s+['"][^'"]*\/app\.module['"]/;
const ALLOWED_IMPORTERS = [/^apps\/api\/src\/app\.module\.ts$/, /^apps\/web\/src\/app\//];

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (!/\.tsx?$/.test(entry.name)) continue;
    const rel = relative(root, full);
    const inProprietary = rel.split(sep).includes('proprietary');
    const firstLine = readFileSync(full, 'utf8').split('\n', 1)[0].trim();
    const text = readFileSync(full, 'utf8');
    const posix = rel.split(sep).join('/');
    if (!inProprietary && IMPORT_RE.test(text) && !ALLOWED_IMPORTERS.some((re) => re.test(posix))) {
      badImports.push(rel);
    }
    if (inProprietary && posix.startsWith('apps/web/') && WEB_CORE_UPWARD_RE.test(text)) {
      badInternalImports.push(`${rel} (imports core features/ or widgets/)`);
    }
    if (inProprietary && posix.startsWith('apps/api/') && API_APP_MODULE_RE.test(text)) {
      badInternalImports.push(`${rel} (imports app.module)`);
    }
    if (inProprietary && firstLine !== HEADER) missing.push(rel);
    if (!inProprietary && readFileSync(full, 'utf8').includes('LicenseRef-Statter-Proprietary')) {
      leaked.push(rel);
    }
  }
}

walk(root);

if (missing.length || leaked.length || badImports.length || badInternalImports.length) {
  if (badImports.length) console.error(`Forbidden import of proprietary/ (allowed only from apps/api/src/app.module.ts and apps/web/src/app/**):\n  ${badImports.join('\n  ')}`);
  if (badInternalImports.length) console.error(`Forbidden import inside proprietary/ (web slices import only @/entities, @/shared, @/proprietary/...):\n  ${badInternalImports.join('\n  ')}`);
  if (missing.length) console.error(`Missing SPDX header (first line must be "${HEADER}"):\n  ${missing.join('\n  ')}`);
  if (leaked.length) console.error(`Proprietary SPDX header outside proprietary/:\n  ${leaked.join('\n  ')}`);
  process.exit(1);
}
console.log('License headers OK');
