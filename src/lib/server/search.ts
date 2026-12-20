import { db } from './db.ts';
import { COLS, READY, type MediaItem } from './media.ts';
import type { Person } from './people.ts';
import { scenesWhere, type Scene } from './tapes.ts';

export type SearchResults = {
	query: string;
	year: number | null;
	people: Person[];
	tapes: { id: number; name: string }[];
	scenes: Scene[];
	items: MediaItem[];
};

export function searchArchive(raw: string): SearchResults {
	const query = raw.trim().slice(0, 100);
	if (!query) return { query: '', year: null, people: [], tapes: [], scenes: [], items: [] };

	const like = `%${query.replace(/[%_\\]/g, '\\$&')}%`;
	const year = /^\d{4}$/.test(query) ? Number(query) : null;

	const people = db
		.prepare("SELECT id, name FROM people WHERE name LIKE ? ESCAPE '\\' ORDER BY name COLLATE NOCASE LIMIT 20")
		.all(like) as Person[];

	const tapes = db
		.prepare("SELECT id, name FROM tapes WHERE name LIKE ? ESCAPE '\\' ORDER BY id LIMIT 20")
		.all(like) as { id: number; name: string }[];

	const scenes = year
		? scenesWhere(
				"(year = ? OR title LIKE ? ESCAPE '\\' OR tape_name LIKE ? ESCAPE '\\' OR id IN (SELECT chapter_id FROM comments WHERE chapter_id IS NOT NULL AND body LIKE ? ESCAPE '\\'))",
				year,
				like,
				like,
				like
			)
		: scenesWhere(
				"(title LIKE ? ESCAPE '\\' OR tape_name LIKE ? ESCAPE '\\' OR id IN (SELECT chapter_id FROM comments WHERE chapter_id IS NOT NULL AND body LIKE ? ESCAPE '\\') OR id IN (SELECT cp.chapter_id FROM chapter_people cp JOIN people p ON p.id = cp.person_id WHERE p.name LIKE ? ESCAPE '\\'))",
				like,
				like,
				like,
				like
			);

	const items = (
		year
			? db
					.prepare(
						`SELECT ${COLS} FROM media WHERE ${READY} AND (
							year = ? OR title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\'
							OR id IN (SELECT media_id FROM comments WHERE media_id IS NOT NULL AND body LIKE ? ESCAPE '\\')
						) ORDER BY taken_at IS NULL, taken_at, id LIMIT 100`
					)
					.all(year, like, like, like)
			: db
					.prepare(
						`SELECT ${COLS} FROM media WHERE ${READY} AND (
							title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\' OR occasion LIKE ? ESCAPE '\\'
							OR id IN (SELECT media_id FROM comments WHERE media_id IS NOT NULL AND body LIKE ? ESCAPE '\\')
							OR id IN (SELECT mp.media_id FROM media_people mp JOIN people p ON p.id = mp.person_id WHERE p.name LIKE ? ESCAPE '\\')
						) ORDER BY taken_at IS NULL, taken_at, id LIMIT 100`
					)
					.all(like, like, like, like, like)
	) as MediaItem[];

	return { query, year, people, tapes, scenes: scenes.slice(0, 60), items };
}
