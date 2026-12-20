import { error, json } from '@sveltejs/kit';
import { addComment, deleteComment } from '#lib/server/social.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, locals }) => {
	const { media, chapter, body } = (await request.json().catch(() => ({}))) as {
		media?: number;
		chapter?: number;
		body?: string;
	};
	const kind = typeof media === 'number' ? 'media' : typeof chapter === 'number' ? 'chapter' : null;
	const id = kind === 'media' ? media! : chapter!;
	if (!kind || !Number.isInteger(id)) error(400, 'Missing item.');
	const comment = addComment(kind, id, locals.user!.id, String(body ?? ''));
	if (!comment) error(400, 'Write a note first.');
	return json(comment);
};

export const DELETE: RequestHandler = async ({ request, locals }) => {
	const { id } = (await request.json().catch(() => ({}))) as { id?: number };
	if (typeof id !== 'number' || !Number.isInteger(id)) error(400, 'Missing comment.');
	const ok = deleteComment(id, locals.user!.id, !!locals.user!.is_admin);
	if (!ok) error(403, 'Could not remove that note.');
	return json({ ok: true });
};
