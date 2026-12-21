import { error, json } from '@sveltejs/kit';
import { recordChapterView } from '#lib/server/tapes.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request }) => {
	const { chapter } = (await request.json().catch(() => ({}))) as { chapter?: number };
	if (typeof chapter !== 'number' || !Number.isInteger(chapter)) error(400, 'Missing memory.');
	try {
		return json({ views: recordChapterView(chapter) });
	} catch {
		error(404);
	}
};
