import type { Metadata } from 'next';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import './globals.css';
import { ThemeProvider } from './theme-provider';
import { MotionProvider } from '@/components/motion';
import { ToastProvider } from '@/components/ui/toast';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';

const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();

export const metadata: Metadata = {
  title: 'Doorstep Kenya — Find Reliable Local Professionals',
  description:
    'Find reliable professionals for everyday services across Kenya. Compare starting prices in KES, check availability, and send a quote request for home repairs, maintenance, cleaning, moving, and more.',
  metadataBase: new URL(configuredSiteUrl || 'http://localhost:3000'),
  openGraph: {
    title: 'Doorstep Kenya — Find Reliable Local Professionals',
    description:
      'Connect with local service professionals across Kenya for repairs, maintenance, cleaning, moving, and other everyday needs.',
    type: 'website',
    locale: 'en_KE',
    siteName: 'Doorstep',
    images: [
      {
        url: '/images/hero-main.jpg',
        width: 1200,
        height: 630,
        alt: 'Doorstep — Local service professionals across Kenya',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Doorstep Kenya — Find Reliable Local Professionals',
    description:
      'Connect with local service professionals across Kenya for repairs, maintenance, cleaning, moving, and other everyday needs.',
    images: ['/images/hero-main.jpg'],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <MotionProvider>
            <ToastProvider>
              <SiteHeader />
              {children}
              <SiteFooter />
            </ToastProvider>
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
