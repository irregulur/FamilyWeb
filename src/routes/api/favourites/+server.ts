import { error, json } from '@sveltejs/kit';
import { toggleFavourite } from '#lib/server/social.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, locals }) => {
	const { media, chapter } = (await request.json().catch(() => ({}))) as {
		media?: number;
		chapter?: number;
	};
	const kind = typeof media === 'number' ? 'media' : typeof chapter === 'number' ? 'chapter' : null;
	const id = kind === 'media' ? media! : chapter!;
	if (!kind || !Number.isInteger(id)) error(400, 'Missing item.');
	return json(toggleFavourite(kind, id, locals.user!.id));
};
