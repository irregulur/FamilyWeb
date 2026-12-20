import { searchArchive } from '#lib/server/search.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => searchArchive(url.searchParams.get('q') ?? '');
