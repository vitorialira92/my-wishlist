import type { Metadata, Viewport } from 'next'
import { Toaster } from 'sonner'
import '@fontsource/cormorant-garamond/400.css'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/cormorant-garamond/400-italic.css'
import '@fontsource/cormorant-garamond/500-italic.css'
import '@fontsource-variable/manrope'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'My Wishlist', template: '%s · My Wishlist' },
  description: 'Lista de presentes para aniversário e Natal.',
  robots: { index: false, follow: false },
  openGraph: { title: 'My Wishlist', description: 'Lista de presentes para aniversário e Natal.', type: 'website' },
}

export const viewport: Viewport = {
  themeColor: '#faf7f2',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh">
        {children}
        <Toaster
          position="bottom-center"
          toastOptions={{
            classNames: {
              toast: '!rounded-xs !border !border-sand !bg-ivory !font-sans !text-espresso !shadow-lg',
              success: '!border-sage/40',
              error: '!border-wine/40',
            },
          }}
        />
      </body>
    </html>
  )
}
