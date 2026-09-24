import { createGetUrl } from 'fumadocs-core/source';

export const appName = 'Statter';
export const docsRoute = '/docs';
export const docsImageRoute = '/og/docs';

export const gitConfig = {
  user: 'statterdotspace',
  repo: 'statter',
  branch: 'main',
};

export function getPageMarkdownUrl(page: { path: string }) {
  return { url: `${docsRoute}/${page.path.replace(/\.mdx$/i, '.md')}` };
}

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, 'image.png'];

  return { segments, url: getImageUrl(segments, page.locale) };
}
