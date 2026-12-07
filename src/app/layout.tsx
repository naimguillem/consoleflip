import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'ConsoleFlip - Radar de oportunidades para compraventa de consolas',
  description: 'Gestiona tus compras y ventas de consolas, videojuegos y accesorios. Calcula rentabilidad, rastrea oportunidades y optimiza tus beneficios.',
  keywords: ['consolas', 'videojuegos', 'compraventa', 'rentabilidad', 'inversión', 'Vinted', 'Wallapop'],
  authors: [{ name: 'ConsoleFlip' }],
  openGraph: {
    title: 'ConsoleFlip - Tu radar de oportunidades',
    description: 'Gestiona tus compras y ventas de consolas con cálculos de rentabilidad precisos.',
    type: 'website',
  },
  // PWA metadata
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'ConsoleFlip',
  },
  formatDetection: {
    telephone: false,
  },
  themeColor: '#1a1a2e',
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/icons/icon-192x192.png" />
        <link rel="icon" type="image/png" sizes="32x32" href="/icons/icon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/icons/icon-16x16.png" />
        <meta name="theme-color" content="#1a1a2e" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="ConsoleFlip" />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  )
}