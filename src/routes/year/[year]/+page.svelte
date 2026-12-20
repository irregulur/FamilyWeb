<script lang="ts">
	import { count, dots } from '#lib/format.ts';
	import { BILLBOARD_TOP_SONGS } from '#lib/yearbook.ts';
	import MediaGrid from '#lib/components/MediaGrid.svelte';
	import SceneGrid from '#lib/components/SceneGrid.svelte';
	import Slideshow from '#lib/components/Slideshow.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const songs = $derived(BILLBOARD_TOP_SONGS[data.year] ?? []);
</script>

<svelte:head><title>{data.year}</title></svelte:head>

<section class="flex flex-col items-center gap-5 pt-10 pb-8 text-center md:pt-14">
	<div>
		<p class="eyebrow">The year</p>
		<h1 class="mt-2 text-[76px] leading-[0.9] md:text-[108px]">{data.year}</h1>
		<p class="mt-4 text-muted">
			{dots(
				count(data.items.length, 'photo or video', 'photos & videos'),
				count(data.scenes.length, 'memory on tape', 'memories on tape')
			)}
		</p>
	</div>
	<nav class="flex flex-wrap items-center justify-center gap-2 font-mono text-sm">
		{#if data.prev}<a href="/year/{data.prev}" class="btn-ghost h-10!">← {data.prev}</a>{/if}
		<Slideshow title="Year {data.year}" items={data.items} scenes={data.scenes} />
		{#if data.next}<a href="/year/{data.next}" class="btn-ghost h-10!">{data.next} →</a>{/if}
	</nav>
</section>

{#if songs.length}
	<section class="mb-8 rounded-xl border border-line bg-surface px-5 py-4 text-center shadow-soft">
		<p class="eyebrow">♪ On the radio in {data.year} · Billboard Hot 100</p>
		<ol class="mt-3 grid gap-3 sm:grid-cols-3 sm:gap-4">
			{#each songs as song, i (song.title)}
				<li class="text-sm">
					<span class="font-mono text-xs font-bold text-gold">#{i + 1}</span>
					<span class="mt-0.5 block font-serif text-base italic">{song.title}</span>
					<span class="block text-xs text-muted">{song.artist}</span>
				</li>
			{/each}
		</ol>
	</section>
{/if}

{#if data.scenes.length}
	<section class="border-t border-line py-8">
		<div class="mb-6 text-center">
			<p class="eyebrow mb-1.5">On tape</p>
			<h2 class="text-3xl">Home movies from {data.year}</h2>
		</div>
		<SceneGrid scenes={data.scenes} />
	</section>
{/if}

{#if data.items.length}
	<section class="border-t border-line py-8">
		{#if data.scenes.length}
			<div class="mb-6 text-center">
				<p class="eyebrow mb-1.5">Photos & videos</p>
				<h2 class="text-3xl">The rest of {data.year}</h2>
			</div>
		{/if}
		<MediaGrid items={data.items} />
	</section>
{/if}
