// Family stories/comments and favourites (♥) on photos, videos, and tape scenes.
import { db } from './db.ts';
import { COLS, READY, type MediaItem } from './media.ts';
import { scenesWhere } from './tapes.ts';

export type TargetKind = 'media' | 'chapter';
export type Comment = { id: number; user_id: number; author: string; body: string; created_at: string };
export type FavouriteInfo = { favourited: boolean; count: number };

export function commentsOn(kind: TargetKind, id: number): Comment[] {
	const col = kind === 'media' ? 'media_id' : 'chapter_id';
	return db
		.prepare(
			`SELECT c.id, c.user_id, u.name AS author, c.body, c.created_at
			 FROM comments c JOIN users u ON u.id = c.user_id
			 WHERE c.${col} = ? ORDER BY c.created_at, c.id`
		)
		.all(id) as Comment[];
}

export function addComment(kind: TargetKind, id: number, userId: number, raw: string): Comment | null {
	const body = raw.trim().slice(0, 2000);
	if (!body) return null;
	const r = db
		.prepare('INSERT INTO comments (media_id, chapter_id, user_id, body) VALUES (?, ?, ?, ?)')
		.run(kind === 'media' ? id : null, kind === 'chapter' ? id : null, userId, body);
	return db
		.prepare('SELECT c.id, c.user_id, u.name AS author, c.body, c.created_at FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?')
		.get(Number(r.lastInsertRowid)) as Comment;
}

export function deleteComment(commentId: number, userId: number, isAdmin: boolean): boolean {
	const r = isAdmin
		? db.prepare('DELETE FROM comments WHERE id = ?').run(commentId)
		: db.prepare('DELETE FROM comments WHERE id = ? AND user_id = ?').run(commentId, userId);
	return Number(r.changes) > 0;
}

export function favouriteInfo(kind: TargetKind, id: number, userId: number): FavouriteInfo {
	const table = `${kind}_favourites`;
	const col = `${kind}_id`;
	const row = db
		.prepare(`SELECT count(*) AS count, coalesce(sum(user_id = ?), 0) AS mine FROM ${table} WHERE ${col} = ?`)
		.get(userId, id) as { count: number; mine: number };
	return { favourited: row.mine > 0, count: row.count };
}

export function toggleFavourite(kind: TargetKind, id: number, userId: number): FavouriteInfo {
	const table = `${kind}_favourites`;
	const col = `${kind}_id`;
	const del = db.prepare(`DELETE FROM ${table} WHERE ${col} = ? AND user_id = ?`).run(id, userId);
	if (!Number(del.changes)) {
		db.prepare(`INSERT OR IGNORE INTO ${table} (${col}, user_id) VALUES (?, ?)`).run(id, userId);
	}
	return favouriteInfo(kind, id, userId);
}

/** One person's favourites, or everyone's favourites when userId is omitted. */
export function favouritesList(userId?: number) {
	if (userId != null) {
		return {
			items: db
				.prepare(
					`SELECT ${COLS} FROM media WHERE ${READY} AND id IN (SELECT media_id FROM media_favourites WHERE user_id = ?)
					 ORDER BY taken_at IS NULL, taken_at, id`
				)
				.all(userId) as MediaItem[],
			scenes: scenesWhere('id IN (SELECT chapter_id FROM chapter_favourites WHERE user_id = ?)', userId)
		};
	}
	return {
		items: db
			.prepare(
				`SELECT ${COLS} FROM media WHERE ${READY} AND id IN (SELECT media_id FROM media_favourites)
				 ORDER BY (SELECT count(*) FROM media_favourites f WHERE f.media_id = media.id) DESC, taken_at IS NULL, taken_at, id`
			)
			.all() as MediaItem[],
		scenes: scenesWhere('id IN (SELECT chapter_id FROM chapter_favourites)')
	};
}
