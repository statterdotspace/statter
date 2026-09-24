import { createOpenAPI } from 'fumadocs-openapi/server';

/**
 * OpenAPI server instance. Reads the spec that `apps/api` generates and the
 * `openapi:mdx` script copies to `apps/docs/openapi.json`.
 */
export const openapi = createOpenAPI({
  input: ['./openapi.json'],
});
