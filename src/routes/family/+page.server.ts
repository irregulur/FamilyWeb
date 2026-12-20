import { error } from '@sveltejs/kit';
import QRCode from 'qrcode';
import { createInvite, openInvites, revokeInvite } from '#lib/server/auth.ts';
import { db } from '#lib/server/db.ts';
import { addDemo, addingDemo, removeDemo } from '#lib/server/demo.ts';
import { DEFAULTS, getSettings, saveSettings, siteName } from '#lib/server/settings.ts';
import type { Actions, PageServerLoad } from './$types';

const makeQr = (url: string) => QRCode.toString(url, { type: 'svg', margin: 1, color: { dark: '#1f1b17', light: '#ffffff' } });

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user?.is_admin) error(403, 'Only the archive owner can manage family members.');
	const members = db
		.prepare(
			`SELECT u.name, u.email, u.is_admin, coalesce(sum(m.demo = 0), 0) AS uploads
			 FROM users u LEFT JOIN media m ON m.uploaded_by = u.id GROUP BY u.id ORDER BY u.created_at`
		)
		.all() as { name: string; email: string; is_admin: number; uploads: number }[];
	const settings = getSettings();
	const invites = await Promise.all(
		openInvites().map(async (inv) => {
			const link = `${url.origin}/invite/${inv.code}`;
			return { ...inv, link, qr: await makeQr(link) };
		})
	);
	return { members, invites, addingSamples: addingDemo(), settings, siteName: siteName(settings), defaults: DEFAULTS };
};

export const actions: Actions = {
	invite: async ({ request, locals, url }) => {
		if (!locals.user?.is_admin) error(403);
		const note = String((await request.formData()).get('note') ?? '').trim();
		const code = createInvite(note, locals.user.id);
		const link = `${url.origin}/invite/${code}`;
		return { code, link, note, qr: await makeQr(link) };
	},
	revokeInvite: async ({ request, locals }) => {
		if (!locals.user?.is_admin) error(403);
		const code = String((await request.formData()).get('code') ?? '').trim();
		if (code) revokeInvite(code);
		return { revoked: true };
	},
	frontPage: async ({ request, locals }) => {
		if (!locals.user?.is_admin) error(403);
		const form = await request.formData();
		saveSettings(Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, String(form.get(k) ?? '').slice(0, 600)])));
		return { frontPageSaved: true };
	},
	addSamples: ({ locals }) => {
		if (!locals.user?.is_admin) error(403);
		addDemo(locals.user.id);
		return { samplesStarted: true };
	},
	removeSamples: ({ locals }) => {
		if (!locals.user?.is_admin) error(403);
		return { samplesRemoved: removeDemo() };
	}
};
