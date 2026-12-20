<script lang="ts">
	import MediaGrid from '#lib/components/MediaGrid.svelte';
	import SceneGrid from '#lib/components/SceneGrid.svelte';
	import Slideshow from '#lib/components/Slideshow.svelte';
	import { count } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let tab = $state<'family' | 'mine'>('family');
	const shown = $derived(tab === 'family' ? data.family : data.mine);
	const total = $derived(shown.items.length + shown.scenes.length);
</script>

<svelte:head><title>Favourites</title></svelte:head>

<section class="flex flex-wrap items-end justify-between gap-6 pt-12 pb-10 md:pt-16">
	<div>
		<p class="eyebrow">Best of</p>
		<h1 class="mt-3 text-5xl leading-[1.05] md:text-6xl">Favourites</h1>
		<p class="mt-4 max-w-2xl text-muted">
			Photos, videos and tape memories someone in the family tapped <b>♥ Favourite</b> on.
		</p>
	</div>
	<div class="flex flex-wrap items-center gap-3">
		<Slideshow title={tab === 'family' ? 'Family favourites' : 'Your favourites'} items={shown.items} scenes={shown.scenes} />
		<div class="flex gap-1 rounded-full border border-line p-1">
		<button
			type="button"
			onclick={() => (tab = 'family')}
			class="rounded-full px-4 py-1.5 text-sm transition {tab === 'family' ? 'bg-ink text-bg' : 'text-muted hover:text-ink'}"
		>
			Family ({data.family.items.length + data.family.scenes.length})
		</button>
		<button
			type="button"
			onclick={() => (tab = 'mine')}
			class="rounded-full px-4 py-1.5 text-sm transition {tab === 'mine' ? 'bg-ink text-bg' : 'text-muted hover:text-ink'}"
		>
			Yours ({data.mine.items.length + data.mine.scenes.length})
		</button>
		</div>
	</div>
</section>

{#if !total}
	<p class="border-t border-line pt-8 text-muted">
		{tab === 'mine'
			? 'You haven’t favourited anything yet — open any photo, video or tape memory and tap ♡ Favourite.'
			: 'Nobody has favourited anything yet — open any photo, video or tape memory and tap ♡ Favourite.'}
	</p>
{:else}
	{#if shown.scenes.length}
		<section class="border-t border-line pt-8">
			<div class="mb-5 flex items-baseline justify-between">
				<h2 class="text-3xl">On tape</h2>
				<span class="mono text-muted">{count(shown.scenes.length, 'memory', 'memories')}</span>
			</div>
			<SceneGrid scenes={shown.scenes} />
		</section>
	{/if}

	{#if shown.items.length}
		<section class="mt-12 border-t border-line pt-8 first:mt-0">
			<div class="mb-5 flex items-baseline justify-between">
				<h2 class="text-3xl">Photos &amp; videos</h2>
				<span class="mono text-muted">{count(shown.items.length, 'memory', 'memories')}</span>
			</div>
			<MediaGrid items={shown.items} />
		</section>
	{/if}
{/if}
