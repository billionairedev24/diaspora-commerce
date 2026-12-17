import '@afrotransact/tokens/fonts.css';
import '@afrotransact/tokens/tokens.css';
import '@afrotransact/ui/global.css';
import './app.css';

import { dirOf } from '@afrotransact/i18n';
import { I18nProvider } from '@afrotransact/i18n/react';
import { WebVitalsReporter } from '@afrotransact/telemetry/next/components';
import { resolvedVariables } from '@afrotransact/tokens';
import { type Metadata, type Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import { type ReactNode } from 'react';

import { maintenanceProps } from '@/components/shell/maintenanceProps';
import { MaintenanceScreen } from '@/components/shell/MaintenanceScreen';
import { ServiceWorkerRegistration } from '@/components/shell/ServiceWorkerRegistration';
import { SignInPending } from '@/components/shell/SignInPending';
import { messagesFor } from '@/i18n/catalogs';
import { getLocale, getT } from '@/i18n/server';
import { publicWebUrl } from '@/lib/config';
import { CONSENT_COOKIE, headerGpc, parseConsent } from '@/lib/consent/consent';
import { ConsentGate } from '@/lib/consent/ConsentProvider';
import { FeaturesProvider } from '@/lib/features/FeaturesProvider';
import { features } from '@/lib/features/flags';
import { maintenanceNow } from '@/lib/maintenance';
import { Providers } from '@/lib/query/Providers';
import { getIndexingPolicy } from '@/lib/seo/server';

export async function generateMetadata(): Promise<Metadata> {
  const [t, policy] = await Promise.all([getT(), getIndexingPolicy()]);
  const description = features().services ? t('meta.description') : t('meta.descriptionSellers');
  return {
    title: { default: t('meta.title'), template: '%s · AfroTransact' },
    // Fail closed: a host that is not the prod canonical host is noindex in the markup too (the X-Robots-Tag header says the same).
    ...(policy.indexable ? {} : { robots: { index: false, follow: false } }),
    description,
    metadataBase: publicWebUrl(),
    applicationName: 'AfroTransact',
    // Installable web app (docs/engineering/pwa.md): the manifest link and the iOS Add to Home Screen icon and title.
    manifest: '/manifest.webmanifest',
    icons: { icon: '/logo-mark.svg', apple: '/icons/apple-touch-icon.png' },
    appleWebApp: { capable: true, title: 'AfroTransact', statusBarStyle: 'default' },
    openGraph: { siteName: 'AfroTransact', type: 'website', title: t('meta.title'), description },
    twitter: { card: 'summary', title: t('meta.title'), description }
  };
}

// viewport-fit=cover: the page runs edge to edge on notched phones; sticky bars pad themselves with the safe-area insets.
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: resolvedVariables['--at-color-header-bg'] };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const t = await getT();
  const [jar, h] = await Promise.all([cookies(), headers()]);
  const maintenance = await maintenanceNow();
  const consent = parseConsent(jar.get(CONSENT_COOKIE)?.value);
  return (
    // suppressHydrationWarning: browser extensions stamp classes / attributes onto <html> before React hydrates
    // (e.g. Storylane's js-storylane-extension), which React reports as a root attribute mismatch. It covers
    // <html>'s own attributes only -- children still warn normally.
    <html lang={locale} dir={dirOf(locale)} suppressHydrationWarning>
      <body>
        <a href="#main" className="at-skip-link">
          {t('a11y.skip')}
        </a>
        <FeaturesProvider value={features()}>
          <I18nProvider locale={locale} messages={messagesFor(locale)}>
            <SignInPending />
            <ServiceWorkerRegistration />
            <Providers consent={consent} gpc={headerGpc(h.get('sec-gpc'))}>
              {/* Page-performance measurement is an analytics cookie category: only with consent (S192). */}
              <ConsentGate category="analytics">
                <WebVitalsReporter />
              </ConsentGate>
              {maintenance ? <MaintenanceScreen {...maintenanceProps(maintenance, locale, t)} /> : children}
            </Providers>
          </I18nProvider>
        </FeaturesProvider>
      </body>
    </html>
  );
}
