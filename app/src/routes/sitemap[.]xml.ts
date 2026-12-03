import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin = new URL(request.url).origin
        const today = new Date().toISOString().split('T')[0]
        const publicPaths = [
          { path: '/', priority: '1.0', changefreq: 'weekly' },
          { path: '/commandes', priority: '0.8', changefreq: 'weekly' },
          { path: '/mobilite', priority: '0.8', changefreq: 'weekly' },
          { path: '/annuaire', priority: '0.9', changefreq: 'weekly' },
          { path: '/devenir-partenaire', priority: '0.7', changefreq: 'monthly' },
          { path: '/professionnel', priority: '0.6', changefreq: 'monthly' },
          { path: '/reserver-voiture', priority: '0.7', changefreq: 'weekly' },
        ]
        const xml = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...publicPaths.flatMap(({ path, priority, changefreq }) => [
            '  <url>',
            `    <loc>${origin}${path}</loc>`,
            `    <lastmod>${today}</lastmod>`,
            `    <changefreq>${changefreq}</changefreq>`,
            `    <priority>${priority}</priority>`,
            '  </url>',
          ]),
          '</urlset>',
        ].join('\n')
        return new Response(xml, {
          headers: {
            'Content-Type': 'application/xml; charset=utf-8',
            'Cache-Control': 'public, max-age=3600',
          },
        })
      },
    },
  },
})
