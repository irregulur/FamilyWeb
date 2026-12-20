import { getSettings, siteName } from '#lib/server/settings.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = () => {
	const name = siteName(getSettings());
	return new Response(
		JSON.stringify({
			name,
			short_name: name,
			description: 'Private family photo and home video archive.',
			start_url: '/',
			scope: '/',
			display: 'standalone',
			background_color: '#f5f1ea',
			theme_color: '#7a1f2b',
			icons: [
				{ src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
				{ src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
			]
		}),
		{
			headers: {
				'content-type': 'application/manifest+json; charset=utf-8',
				'cache-control': 'public, max-age=3600'
			}
		}
	);
};
