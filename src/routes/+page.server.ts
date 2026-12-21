import { christmasCount, featured, mediaForOccasion, occasionCounts, onThisDay, timelineYears, totals, undatedCount } from '#lib/server/media.ts';
import { getSettings } from '#lib/server/settings.ts';
import { allTapes, digitizedCount, scenesForOccasion } from '#lib/server/tapes.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const today = new Date();
	const mm = String(today.getMonth() + 1).padStart(2, '0');
	const dd = String(today.getDate()).padStart(2, '0');
	const todayLabel = today.toLocaleDateString('en', { month: 'long', day: 'numeric' });
	return {
		years: timelineYears(),
		occasions: Object.fromEntries(occasionCounts()),
		undated: undatedCount(),
		totals: totals(),
		tapes: allTapes(),
		digitized: digitizedCount(),
		christmases: christmasCount(),
		christmasMedia: {
			items: mediaForOccasion('christmas'),
			scenes: scenesForOccasion('christmas')
		},
		featured: featured(),
		onThisDay: onThisDay(`${mm}-${dd}`),
		todayLabel,
		settings: getSettings()
	};
};
