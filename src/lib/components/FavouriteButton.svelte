<script lang="ts">
	import type { FavouriteInfo } from '#lib/server/social.ts';

	let {
		info,
		media,
		chapter,
		full = false
	}: { info: FavouriteInfo; media?: number; chapter?: number; full?: boolean } = $props();

	let updated = $state<FavouriteInfo | null>(null);
	const current = $derived(updated ?? info);
	let busy = $state(false);

	async function toggle() {
		if (busy) return;
		busy = true;
		try {
			const r = await fetch('/api/favourites', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(media != null ? { media } : { chapter })
			});
			if (r.ok) updated = await r.json();
		} finally {
			busy = false;
		}
	}
</script>

<button
	type="button"
	onclick={toggle}
	disabled={busy}
	aria-pressed={current.favourited}
	class="btn-ghost {full ? 'w-full' : 'h-11! sm:h-9!'} {current.favourited ? 'border-accent! text-accent!' : ''}"
>
	<span aria-hidden="true" class="text-base leading-none">{current.favourited ? '♥' : '♡'}</span>
	<span>{current.favourited ? 'Favourited' : 'Favourite'}{current.count ? ` · ${current.count}` : ''}</span>
</button>
