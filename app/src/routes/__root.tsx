import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Outlet, Link, createRootRouteWithContext, HeadContent, Scripts } from '@tanstack/react-router'
import { useEffect, type ReactNode } from 'react'
import { reportHiggsfieldError } from '../lib/higgsfield-error-reporting'
import appCss from '../styles.css?url'
import appMetaJson from '../app-meta.json'
import { VoiceAssistant } from '../components/voice-assistant'

type AppMeta = { og_title?: string | null; og_description?: string | null; og_image_url?: string | null; favicon_url?: string | null }
const appMeta = appMetaJson as AppMeta
declare const __HF_DESIGN_INSPECTOR__: boolean

function buildHead(meta: AppMeta) {
  const title = meta.og_title || 'DAKAR SERVICES | Annuaire local de Dakar'
  const description = meta.og_description || 'Trouvez facilement un professionnel et les services de proximité à Dakar.'
  const favicon = meta.favicon_url || '/favicon.svg'
  const image = meta.og_image_url || 'https://dakar-services.higgsfield.app/og-dakar-services.png'
  return {
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title },
      { name: 'description', content: description },
      { name: 'author', content: 'DAKAR SERVICES' },
      { name: 'theme-color', content: '#f4e45b' },
      { name: 'mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
      { name: 'apple-mobile-web-app-title', content: 'DAKAR SERVICES' },
      { name: 'robots', content: 'index, follow, max-image-preview:large' },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: 'DAKAR SERVICES' },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:image', content: image },
      { property: 'og:url', content: 'https://dakar-services.higgsfield.app/' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: title },
      { name: 'twitter:description', content: description },
      { name: 'twitter:image', content: image },
    ],
    links: [{ rel: 'stylesheet', href: appCss }, { rel: 'icon', href: '/favicon.ico', sizes: '32x32' }, { rel: 'icon', href: favicon, type: 'image/svg+xml' }, { rel: 'icon', href: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' }, { rel: 'icon', href: '/icons/favicon-16.png', sizes: '16x16', type: 'image/png' }, { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }, { rel: 'manifest', href: '/site.webmanifest' }, { rel: 'canonical', href: 'https://dakar-services.higgsfield.app/' }],
  }
}

function NotFound() {
  return <main className="not-found"><span className="brand-mark">D<span>.</span></span><h1>Cette page n’existe pas.</h1><p>Revenez à l’annuaire DAKAR SERVICES.</p><Link to="/">Retour à l’accueil ↗</Link></main>
}

function ErrorPage({ reset }: { error: unknown; reset: () => void }) {
  return <main className="not-found"><span className="brand-mark">D<span>.</span></span><h1>Un petit problème est survenu.</h1><p>Veuillez réessayer dans un instant.</p><button onClick={reset}>Réessayer ↻</button></main>
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => buildHead(appMeta),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFound,
  errorComponent: ErrorPage,
})

function RootShell({ children }: { children: ReactNode }) {
  return <html lang="fr"><head><HeadContent /></head><body>{children}<Scripts /></body></html>
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext()
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/service-worker.js', { scope: '/' }).catch((error) => {
        reportHiggsfieldError(error instanceof Error ? error : new Error('Service worker registration failed'), { boundary: 'pwa_service_worker_registration' })
      })
    }
  }, [])
  useEffect(() => {
    if (!__HF_DESIGN_INSPECTOR__) return
    void import('../module/design-inspector/runtime').then(({ installHiggsfieldDesignInspector }) => {
      installHiggsfieldDesignInspector()
    }).catch((error) => {
      reportHiggsfieldError(error instanceof Error ? error : new Error('Failed to load design inspector'), { boundary: 'higgsfield_design_inspector_import' })
    })
  }, [])
  return <QueryClientProvider client={queryClient}><Outlet /><VoiceAssistant /></QueryClientProvider>
}
