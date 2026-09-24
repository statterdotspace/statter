import { readFileSync } from 'node:fs';

/**
 * Renders a single OpenAPI operation to plain Markdown.
 *
 * `fumadocs-openapi` generates MDX pages that are just a `<OpenAPIPage>` shell —
 * the human-readable content only exists as rendered React. That leaves the raw
 * `.mdx` (and any verbatim `.md` mirror of it) empty of API details. This module
 * reconstructs that content from the spec so the mirrored `.md` files — the ones
 * the "copy page" button and AI agents fetch — actually carry the endpoint's
 * parameters, request body, and responses.
 */

type Json = Record<string, unknown>;

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace'] as const;
type HttpMethod = (typeof HTTP_METHODS)[number];

export interface OperationRef {
  path: string;
  method: string;
}

/** Reads and parses an OpenAPI JSON spec from disk. */
export function loadSpec(specPath: string): Json {
  return JSON.parse(readFileSync(specPath, 'utf8')) as Json;
}

/** Follows a local `#/a/b/c` JSON pointer within the document. */
function resolvePointer(doc: Json, ref: string): Json | undefined {
  if (!ref.startsWith('#/')) return undefined;
  let node: unknown = doc;
  for (const raw of ref.slice(2).split('/')) {
    const key = raw.replace(/~1/g, '/').replace(/~0/g, '~');
    if (node == null || typeof node !== 'object') return undefined;
    node = (node as Json)[key];
  }
  return node as Json | undefined;
}

/** Resolves a top-level `$ref` once (leaves nested refs for later passes). */
function deref(doc: Json, node: Json | undefined): Json | undefined {
  if (node && typeof node.$ref === 'string') {
    return resolvePointer(doc, node.$ref) ?? node;
  }
  return node;
}

/** Merges `allOf` members into a single object schema (shallow, best-effort). */
function flattenAllOf(doc: Json, schema: Json): Json {
  if (!Array.isArray(schema.allOf)) return schema;

  const merged: Json = { ...schema };
  delete merged.allOf;
  const properties: Json = { ...((merged.properties as Json) ?? {}) };
  const required = new Set<string>(Array.isArray(merged.required) ? (merged.required as string[]) : []);

  for (const raw of schema.allOf as Json[]) {
    const part = flattenAllOf(doc, deref(doc, raw) ?? {});
    Object.assign(properties, (part.properties as Json) ?? {});
    if (Array.isArray(part.required)) for (const r of part.required as string[]) required.add(r);
    if (part.type && !merged.type) merged.type = part.type;
    if (part.description && !merged.description) merged.description = part.description;
  }

  if (Object.keys(properties).length) merged.properties = properties;
  if (required.size) merged.required = [...required];
  return merged;
}

/** One-line type label for a schema (e.g. `string`, `array of Monitor`, `object`). */
function typeLabel(doc: Json, schema: Json): string {
  if (typeof schema.$ref === 'string') {
    const name = schema.$ref.split('/').pop();
    const resolved = deref(doc, schema);
    return name ?? typeLabel(doc, resolved ?? {});
  }
  const combinator = (schema.oneOf ?? schema.anyOf) as Json[] | undefined;
  if (Array.isArray(combinator)) {
    return combinator.map((s) => typeLabel(doc, deref(doc, s) ?? {})).join(' | ');
  }
  if (schema.type === 'array') {
    const items = deref(doc, schema.items as Json) ?? {};
    return `array of ${typeLabel(doc, items)}`;
  }
  if (schema.enum) return `${schema.type ?? 'string'} enum`;
  if (schema.format) return `${schema.type} <${schema.format}>`;
  return (schema.type as string) ?? 'object';
}

/**
 * Renders a schema's properties as an indented Markdown bullet list.
 * Depth-limited and ref-cycle guarded so recursive schemas terminate.
 */
function renderSchema(doc: Json, schemaRaw: Json | undefined, indent = 0, seen: Set<string> = new Set()): string[] {
  if (!schemaRaw) return [];
  if (typeof schemaRaw.$ref === 'string') {
    if (seen.has(schemaRaw.$ref)) return [`${'  '.repeat(indent)}- _(recursive ${schemaRaw.$ref.split('/').pop()})_`];
    seen = new Set(seen).add(schemaRaw.$ref);
  }

  const schema = flattenAllOf(doc, deref(doc, schemaRaw) ?? {});
  const pad = '  '.repeat(indent);
  const lines: string[] = [];

  if (indent > 8) return lines; // hard stop against pathological nesting

  if (schema.type === 'array' || schema.items) {
    const items = deref(doc, schema.items as Json) ?? {};
    lines.push(...renderSchema(doc, items, indent, seen));
    return lines;
  }

  const properties = schema.properties as Json | undefined;
  const required = new Set<string>(Array.isArray(schema.required) ? (schema.required as string[]) : []);

  if (!properties) {
    const combinator = (schema.oneOf ?? schema.anyOf) as Json[] | undefined;
    if (Array.isArray(combinator)) {
      lines.push(`${pad}- One of:`);
      combinator.forEach((member, i) => {
        lines.push(`${pad}  - Option ${i + 1} (\`${typeLabel(doc, deref(doc, member) ?? {})}\`):`);
        lines.push(...renderSchema(doc, member, indent + 2, seen));
      });
    }
    return lines;
  }

  for (const [name, propRaw] of Object.entries(properties)) {
    const prop = deref(doc, propRaw as Json) ?? {};
    const parts = [`${pad}- \`${name}\` (\`${typeLabel(doc, propRaw as Json)}\`${required.has(name) ? ', required' : ''})`];
    if (prop.description) parts.push(`— ${String(prop.description).replace(/\s+/g, ' ').trim()}`);
    if (Array.isArray(prop.enum)) parts.push(`(enum: ${(prop.enum as unknown[]).map((v) => `\`${v}\``).join(', ')})`);
    lines.push(parts.join(' '));

    // Recurse into nested objects / array item objects.
    const nested = flattenAllOf(doc, deref(doc, propRaw as Json) ?? {});
    if (nested.properties) lines.push(...renderSchema(doc, propRaw as Json, indent + 1, seen));
    else if (nested.type === 'array' && nested.items) {
      const items = flattenAllOf(doc, deref(doc, nested.items as Json) ?? {});
      if (items.properties) lines.push(...renderSchema(doc, nested.items as Json, indent + 1, seen));
    }
  }

  return lines;
}

/** Collects parameters from the path item and operation, resolving refs. */
function collectParameters(doc: Json, pathItem: Json, operation: Json): Json[] {
  const raw = [
    ...(Array.isArray(pathItem.parameters) ? (pathItem.parameters as Json[]) : []),
    ...(Array.isArray(operation.parameters) ? (operation.parameters as Json[]) : []),
  ];
  return raw.map((p) => deref(doc, p) ?? {}).filter((p) => p.name);
}

/** Renders a group of parameters (path/query/header) as a bullet list. */
function renderParameterGroup(doc: Json, params: Json[], location: string, heading: string): string[] {
  const group = params.filter((p) => p.in === location);
  if (!group.length) return [];

  const lines = [`## ${heading}`, ''];
  for (const p of group) {
    const schema = deref(doc, p.schema as Json) ?? {};
    const parts = [`- \`${p.name}\` (\`${typeLabel(doc, (p.schema as Json) ?? {})}\`${p.required ? ', required' : ''})`];
    if (p.description) parts.push(`— ${String(p.description).replace(/\s+/g, ' ').trim()}`);
    if (Array.isArray(schema.enum)) parts.push(`(enum: ${(schema.enum as unknown[]).map((v) => `\`${v}\``).join(', ')})`);
    lines.push(parts.join(' '));
  }
  lines.push('');
  return lines;
}

/** Renders the JSON body/response schema block for a media-type map. */
function renderJsonBody(doc: Json, content: Json | undefined): string[] {
  if (!content) return [];
  const media = (content['application/json'] ?? content[Object.keys(content)[0]]) as Json | undefined;
  if (!media?.schema) return [];

  const body = renderSchema(doc, media.schema as Json);
  return body.length ? body : ['- _(empty object)_'];
}

/** Renders one operation (title, method+path, params, request body, responses). */
export function renderOperation(doc: Json, ref: OperationRef): string {
  const method = ref.method.toLowerCase() as HttpMethod;
  const pathItem = deref(doc, (doc.paths as Json)?.[ref.path] as Json) ?? {};
  const operation = deref(doc, pathItem[method] as Json);
  if (!operation) return `# ${ref.method.toUpperCase()} ${ref.path}\n\n_Operation not found in spec._\n`;

  const lines: string[] = [];
  lines.push(`# ${operation.summary ?? `${ref.method.toUpperCase()} ${ref.path}`}`, '');
  lines.push(`\`${ref.method.toUpperCase()} ${ref.path}\``, '');
  if (operation.description) lines.push(String(operation.description).trim(), '');

  const params = collectParameters(doc, pathItem, operation);
  lines.push(...renderParameterGroup(doc, params, 'path', 'Path parameters'));
  lines.push(...renderParameterGroup(doc, params, 'query', 'Query parameters'));
  lines.push(...renderParameterGroup(doc, params, 'header', 'Headers'));

  const requestBody = deref(doc, operation.requestBody as Json);
  if (requestBody?.content) {
    lines.push('## Request body', '');
    if (requestBody.description) lines.push(String(requestBody.description).trim(), '');
    lines.push(...renderJsonBody(doc, requestBody.content as Json), '');
  }

  const responses = operation.responses as Json | undefined;
  if (responses && Object.keys(responses).length) {
    lines.push('## Responses', '');
    for (const [status, respRaw] of Object.entries(responses)) {
      const resp = deref(doc, respRaw as Json) ?? {};
      lines.push(`### ${status}${resp.description ? ` — ${String(resp.description).trim()}` : ''}`, '');
      const body = renderJsonBody(doc, resp.content as Json);
      if (body.length) lines.push(...body, '');
    }
  }

  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/** Extracts the `operations={[...]}` array embedded in a generated MDX page. */
export function parseOperationsFromMdx(mdx: string): OperationRef[] | null {
  const match = mdx.match(/operations=\{(\[[\s\S]*?\])\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[1]) as OperationRef[];
    return Array.isArray(parsed) && parsed.every((o) => o.path && o.method) ? parsed : null;
  } catch {
    return null;
  }
}
