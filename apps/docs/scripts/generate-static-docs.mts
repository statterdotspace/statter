import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { loadSpec, parseOperationsFromMdx, renderOperation } from './openapi-to-markdown.mjs';

const DOCS_ROOT = resolve(import.meta.dirname, '..');
const CONTENT_ROOT = resolve(DOCS_ROOT, 'content/docs');
const PUBLIC_ROOT = resolve(DOCS_ROOT, 'public/docs');
const SPEC_LOCAL = resolve(DOCS_ROOT, 'openapi.json');

/** Pulls `title`/`description` out of the leading YAML frontmatter, if present. */
function readFrontmatter(mdx: string): { title?: string; description?: string } {
  const match = mdx.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return {};
  const get = (key: string) => {
    // Handles both `key: value` and YAML folded scalars spanning lines.
    const re = new RegExp(`^${key}:\\s*(.*(?:\\n[ \\t]+.*)*)`, 'm');
    const m = match[1].match(re);
    if (!m) return undefined;
    return m[1]
      .replace(/\s+/g, ' ')
      .replace(/^["']|["']$/g, '')
      .trim();
  };
  return { title: get('title'), description: get('description') };
}

function main() {
  rmSync(PUBLIC_ROOT, { recursive: true, force: true });

  const spec = loadSpec(SPEC_LOCAL);
  const files = readdirSync(CONTENT_ROOT, { recursive: true });

  let generated = 0;
  let copied = 0;

  for (const file of files) {
    if (typeof file !== 'string' || !file.endsWith('.mdx')) continue;

    const sourcePath = join(CONTENT_ROOT, file);
    const targetPath = join(PUBLIC_ROOT, file.replace(/\.mdx$/i, '.md'));
    const source = readFileSync(sourcePath, 'utf8');
    const operations = parseOperationsFromMdx(source);

    let output: string;
    if (operations) {
      const { title, description } = readFrontmatter(source);
      const body = operations.map((op) => renderOperation(spec, op)).join('\n\n');
      // Prepend the page description (it isn't part of any single operation).
      const intro = description && !body.includes(description) ? `${description}\n\n` : '';
      output = `${intro}${body}`;
      // Fall back to the frontmatter title if the operation had no summary.
      if (title && !output.startsWith('# ')) output = `# ${title}\n\n${output}`;
      generated += 1;
    } else {
      output = source;
      copied += 1;
    }

    mkdirSync(dirname(targetPath), { recursive: true });
    writeFileSync(targetPath, output.endsWith('\n') ? output : `${output}\n`);
  }

  console.log(
    `Mirrored ${generated + copied} pages into ${PUBLIC_ROOT} (${generated} from spec, ${copied} verbatim)`
  );
}

main();
