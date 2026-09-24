import { copyFileSync, existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { generateFiles } from 'fumadocs-openapi';
import { openapi } from '../lib/openapi';

const DOCS_ROOT = resolve(import.meta.dirname, '..');
const SPEC_SOURCE = resolve(DOCS_ROOT, '../api/openapi.json');
const SPEC_LOCAL = resolve(DOCS_ROOT, 'openapi.json');
const OUTPUT_DIR = resolve(DOCS_ROOT, 'content/docs/api');

const KEEP = new Set(['index.mdx', 'meta.json']);

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace'];

function kebab(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

function controllerOf(operationId: string | undefined): string | undefined {
  return operationId?.match(/^([A-Za-z0-9]+)Controller_/)?.[1];
}

function methodSlug(operationId: string): string {
  return kebab(operationId.replace(/^[A-Za-z0-9]+Controller_/, ''));
}

type SpecDoc = {
  paths?: Record<string, Record<string, { operationId?: string; tags?: string[] }>>;
};

function buildTagControllers(spec: SpecDoc): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const methods of Object.values(spec.paths ?? {})) {
    for (const [method, operation] of Object.entries(methods)) {
      if (!HTTP_METHODS.includes(method)) continue;
      const tag = operation.tags?.[0] ?? 'unknown';
      const controller = controllerOf(operation.operationId) ?? '';
      (map.get(tag) ?? map.set(tag, new Set()).get(tag)!).add(controller);
    }
  }
  return map;
}

async function main() {
  if (!existsSync(SPEC_SOURCE)) {
    throw new Error(
      `OpenAPI spec not found at ${SPEC_SOURCE}. Run "yarn workspace api generate:openapi" first.`
    );
  }

  copyFileSync(SPEC_SOURCE, SPEC_LOCAL);

  if (existsSync(OUTPUT_DIR)) {
    for (const entry of readdirSync(OUTPUT_DIR)) {
      if (!KEEP.has(entry)) rmSync(resolve(OUTPUT_DIR, entry), { recursive: true, force: true });
    }
  }

  const spec = JSON.parse(readFileSync(SPEC_LOCAL, 'utf8')) as SpecDoc;
  const tagControllers = buildTagControllers(spec);

  await generateFiles({
    input: openapi,
    output: OUTPUT_DIR,
    per: 'operation',
    groupBy: 'tag',
    meta: true,
    name(output) {
      if (output.type !== 'operation') return kebab(output.item.name);

      const { path, method } = output.item;
      const operationId = this.document.paths?.[path]?.[method]?.operationId;
      if (!operationId) return kebab(`${method}-${path}`);

      const tag = this.document.paths?.[path]?.[method]?.tags?.[0] ?? 'unknown';
      const controller = controllerOf(operationId);
      const method_ = methodSlug(operationId);

      if (!controller || (tagControllers.get(tag)?.size ?? 0) <= 1) return method_;

      const resource = kebab(controller);
      return resource === kebab(tag) ? method_ : `${resource}/${method_}`;
    },
    beforeWrite(files) {
      const rootMeta = files.findIndex((file) => file.path === 'meta.json');
      if (rootMeta !== -1) files.splice(rootMeta, 1);
    },
  });

  console.log(`Generated API reference pages in ${OUTPUT_DIR}`);
}

main().catch((error) => {
  console.error('Failed to generate API docs:', error);
  process.exit(1);
});
