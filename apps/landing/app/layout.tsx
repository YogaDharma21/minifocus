import type { Metadata } from "next"
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google"

import "./globals.css"

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-sans",
})

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-plex-mono",
})

export const metadata: Metadata = {
  metadataBase: new URL("https://www.focustrackers.my.id"),
  title: {
    default: "MiniFocus",
    template: "%s - MiniFocus",
  },
  description: "A quiet timer, task list, and blocker for focused work.",
  applicationName: "MiniFocus",
  keywords: [
    "MiniFocus",
    "Flow Timer",
    "Task List",
    "Focus Shield",
    "Website Blocker",
    "Deep Work",
  ],
  authors: [{ name: "MiniFocus", url: "https://www.focustrackers.my.id" }],
  creator: "MiniFocus",
  publisher: "MiniFocus",
  alternates: {
    canonical: "https://www.focustrackers.my.id/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://www.focustrackers.my.id",
    siteName: "MiniFocus",
    title: "MiniFocus",
    description: "A quiet timer, task list, and blocker for focused work.",
    images: [
      {
        url: "/icon.png",
        width: 512,
        height: 512,
        alt: "MiniFocus",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "MiniFocus",
    description: "A quiet timer, task list, and blocker for focused work.",
    images: ["/icon.png"],
  },
  icons: {
    icon: [
      { url: "/icon.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon.ico" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
  category: "productivity",
}

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://www.focustrackers.my.id/#website",
      url: "https://www.focustrackers.my.id",
      name: "MiniFocus",
      description: "A quiet timer, task list, and blocker for focused work.",
      publisher: {
        "@id": "https://www.focustrackers.my.id/#organization",
      },
      inLanguage: "en-US",
    },
    {
      "@type": "Organization",
      "@id": "https://www.focustrackers.my.id/#organization",
      name: "MiniFocus",
      url: "https://www.focustrackers.my.id",
      logo: "https://www.focustrackers.my.id/icon.png",
      sameAs: ["https://github.com/YogaDharma21/minifocus"],
    },
    {
      "@type": "SoftwareApplication",
      "@id": "https://www.focustrackers.my.id/#software",
      name: "MiniFocus",
      applicationCategory: "ProductivityApplication",
      operatingSystem: "Web, Windows, macOS, Linux, Android, iOS, Browser",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      url: "https://www.focustrackers.my.id",
      image: "https://www.focustrackers.my.id/icon.png",
      description: "A quiet timer, task list, and blocker for focused work.",
      softwareVersion: "0.0.1",
      featureList: ["Timer", "Tasks", "Shield"],
    },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`${ibmPlexSans.variable} ${ibmPlexMono.variable}`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body>{children}</body>
    </html>
  )
}
