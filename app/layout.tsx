import type { Metadata, Viewport } from 'next'
import './globals.css'
import { AuthProvider } from '@/components/auth-provider'
import { LanguageProvider } from '@/components/i18n-provider'
import { TopLoader } from '@/components/top-loader'

export const metadata: Metadata = {
  title: 'DevDB — Where builders play',
  description: 'Discover, build, and share the repositories powering your next idea.',
  generator: 'v0.app',
  icons: { icon: '/icon.svg' },
}

export const viewport: Viewport = { colorScheme: 'dark', themeColor: '#0D0906' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <LanguageProvider>
          <TopLoader />
          <AuthProvider>{children}</AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  )
}
