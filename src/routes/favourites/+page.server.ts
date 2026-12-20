import { favouritesList } from '#lib/server/social.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => ({
	family: favouritesList(),
	mine: favouritesList(locals.user!.id)
});
