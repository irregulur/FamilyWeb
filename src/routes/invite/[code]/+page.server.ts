import { error, fail, redirect } from '@sveltejs/kit';
import { createUser, inviteUsed, openInvite, readSignup, startSession, useInvite } from '#lib/server/auth.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals }) => {
	// Already signed in: scanning the keepsake QR card takes them straight to the archive
	if (locals.user) redirect(303, '/');
	const invite = openInvite(params.code);
	if (invite) return { note: invite.note };
	// Already used once: send them to login instead of a 404 (keeps the card useful & password-protected)
	if (inviteUsed(params.code)) redirect(303, '/login');
	error(404, 'This invite link has expired or is invalid. Ask for a new one!');
};

export const actions: Actions = {
	default: async ({ request, cookies, url, params }) => {
		if (!openInvite(params.code)) error(404, 'This invite link has already been used or has expired.');
		const s = readSignup(await request.formData());
		if ('error' in s) return fail(400, s);
		const userId = createUser(s.name, s.email, s.password);
		useInvite(params.code, userId);
		startSession(cookies, userId, url);
		redirect(303, '/');
	}
};
