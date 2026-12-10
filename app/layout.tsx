import 'css/tailwind.css'
import 'css/animations.css'
import 'pliny/search/algolia.css'
import 'remark-github-blockquote-alert/alert.css'

import { Space_Grotesk } from 'next/font/google'
import { Analytics, AnalyticsConfig } from 'pliny/analytics'
import Header from '@/components/Header'
import SectionContainer from '@/components/SectionContainer'
import Footer from '@/components/Footer'
import siteMetadata from '@/data/siteMetadata'
import { ThemeProviders } from './theme-providers'
import ThemeColorSync from '@/components/ThemeColorSync'
import GlyphBackdrop from '@/components/GlyphBackdrop'
import { Metadata } from 'next'
import { PageTransition } from '@/components/animations'

const space_grotesk = Space_Grotesk({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-space-grotesk',
})

export const metadata: Metadata = {
  metadataBase: new URL(siteMetadata.siteUrl),
  title: {
    default: siteMetadata.title,
    template: `%s | ${siteMetadata.title}`,
  },
  description: siteMetadata.description,
  openGraph: {
    title: siteMetadata.title,
    description: siteMetadata.description,
    url: './',
    siteName: siteMetadata.title,
    images: [
      {
        url: siteMetadata.socialBanner,
        width: siteMetadata.socialBannerWidth,
        height: siteMetadata.socialBannerHeight,
        alt: `${siteMetadata.headerTitle}｜${siteMetadata.description}`,
      },
    ],
    locale: 'zh_CN',
    type: 'website',
  },
  alternates: {
    canonical: './',
    types: {
      'application/rss+xml': `${siteMetadata.siteUrl}/feed.xml`,
    },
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
  twitter: {
    title: siteMetadata.title,
    card: 'summary_large_image',
    site: '@Leongaooo',
    creator: '@Leongaooo',
    images: [
      {
        url: siteMetadata.socialBanner,
        alt: `${siteMetadata.headerTitle}｜${siteMetadata.description}`,
      },
    ],
  },
  other: {
    'google-adsense-account': 'ca-pub-8203434652506228',
  },
}

const personSchema = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: '高立民',
  alternateName: 'Leon Gao',
  jobTitle: '前端工程师',
  url: siteMetadata.siteUrl.replace(/\/+$/, ''),
  email: siteMetadata.email,
  sameAs: [siteMetadata.github, siteMetadata.x, siteMetadata.linkedin, siteMetadata.juejin].filter(
    Boolean
  ),
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const basePath = process.env.BASE_PATH || ''

  return (
    <html
      lang={siteMetadata.language}
      className={`${space_grotesk.variable} scroll-smooth`}
      suppressHydrationWarning
    >
      <link
        rel="apple-touch-icon"
        sizes="180x180"
        href={`${basePath}/static/favicons/apple-touch-icon.png`}
      />
      <link rel="icon" type="image/svg+xml" href={`${basePath}/static/favicons/favicon.svg`} />
      <link
        rel="icon"
        type="image/png"
        sizes="96x96"
        href={`${basePath}/static/favicons/favicon-96x96.png`}
      />
      <link rel="shortcut icon" sizes="any" href={`${basePath}/static/favicons/favicon.ico`} />
      <link rel="manifest" href={`${basePath}/static/favicons/site.webmanifest`} />
      <link
        rel="mask-icon"
        href={`${basePath}/static/favicons/safari-pinned-tab.svg`}
        color="#0f6b5e"
      />
      <meta name="msapplication-TileColor" content="#000000" />
      <meta name="theme-color" content="#ffffff" />
      <meta name="color-scheme" content="light dark" />
      <meta name="supported-color-schemes" content="light dark" />
      <link rel="alternate" type="application/rss+xml" href={`${basePath}/feed.xml`} />
      <body className="bg-[var(--home-bg)] pl-[calc(100vw-100%)] text-[var(--home-strong)] antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personSchema) }}
        />
        <ThemeProviders>
          <GlyphBackdrop />
          <ThemeColorSync />
          <Analytics analyticsConfig={siteMetadata.analytics as AnalyticsConfig} />
          <a href="#main-content" className="skip-link">
            跳到主内容
          </a>
          <SectionContainer>
            <Header />
            <PageTransition className="flex-1">
              <main id="main-content" tabIndex={-1} className="mb-auto outline-none">
                {children}
              </main>
            </PageTransition>
            <Footer />
          </SectionContainer>
        </ThemeProviders>
      </body>
    </html>
  )
}
