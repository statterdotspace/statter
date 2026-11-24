import type { Metadata } from 'next';

export const APP_NAME = {
  SHORT: 'Statter',
  FULL: 'Statter - Uptime Monitoring & Status Pages',
} as const;

export const APP_DESCRIPTION =
  'Statter monitors your websites, APIs and SSL certificates around the clock, alerts your team the moment something breaks, and keeps your customers informed with hosted status pages.';

export const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3333';

const SEO = {
  CREATOR: 'Statter',
  GITHUB_URL: 'https://github.com/statterdotspace/statter',
  SUPPORT_EMAIL: 'support@statter.app',
  TWITTER_HANDLE: '@statter',
  LOCALE: 'en_US',
  KEYWORDS: [
    'uptime monitoring',
    'website monitoring',
    'api monitoring',
    'ssl monitoring',
    'status page',
    'incident management',
    'downtime alerts',
    'on-call alerting',
  ],
} as const;

export const APP_ASSETS = {
  LOGO: '/images/logo.svg',
  LOGO_MARK: '/images/logo-mark.svg',
  OG_IMAGE: `${APP_URL}/images/opengraph.png`,
  TWITTER_IMAGE: `${APP_URL}/images/twitter-image.png`,
  APPLE_STARTUP: '/images/apple-startup.png',
} as const;

export const APP_TITLE = `${APP_NAME.SHORT} — Your Uptime Checker`;

export const NO_INDEX_PAGE = {
  robots: { index: false, follow: false },
} satisfies Metadata;

export const APP_METADATA: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: APP_TITLE,
    template: `%s | ${APP_NAME.SHORT}`,
  },
  description: APP_DESCRIPTION,
  applicationName: APP_NAME.SHORT,
  creator: SEO.CREATOR,
  publisher: SEO.CREATOR,
  authors: [{ name: SEO.CREATOR, url: SEO.GITHUB_URL }],
  keywords: [...SEO.KEYWORDS],
  manifest: '/site.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon-192.png', type: 'image/png', sizes: '192x192' },
      { url: '/icon-512.png', type: 'image/png', sizes: '512x512' },
    ],
    apple: [{ url: '/apple-icon.png', sizes: '180x180', type: 'image/png' }],
    shortcut: ['/favicon.ico'],
  },
  openGraph: {
    type: 'website',
    siteName: APP_NAME.SHORT,
    title: APP_TITLE,
    description: APP_DESCRIPTION,
    url: APP_URL,
    locale: SEO.LOCALE,
    emails: SEO.SUPPORT_EMAIL,
    images: [
      {
        url: APP_ASSETS.OG_IMAGE,
        width: 1200,
        height: 630,
        alt: APP_NAME.FULL,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    site: SEO.TWITTER_HANDLE,
    creator: SEO.TWITTER_HANDLE,
    title: APP_TITLE,
    description: APP_DESCRIPTION,
    images: [APP_ASSETS.TWITTER_IMAGE],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: APP_NAME.SHORT,
    startupImage: [{ url: APP_ASSETS.APPLE_STARTUP }],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  alternates: {
    canonical: '/',
  },
  formatDetection: {
    telephone: false,
    email: false,
    address: false,
  },
};
