<script lang="ts">
	import { count, dots } from '#lib/format.ts';
	import MediaGrid from '#lib/components/MediaGrid.svelte';
	import SceneGrid from '#lib/components/SceneGrid.svelte';
	import Slideshow from '#lib/components/Slideshow.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const allItems = $derived(data.byYear.flatMap((g) => g.items));
	const allScenes = $derived(data.byYear.flatMap((g) => g.scenes));
</script>

<svelte:head><title>{data.occasion.name}</title></svelte:head>

<section class="flex flex-wrap items-end justify-between gap-6 pt-12 pb-10 md:pt-16">
	<div>
		<p class="eyebrow flex items-center gap-2"><span class="h-2 w-2 rounded-full" style:background={data.occasion.color}></span> The days we celebrated</p>
		<h1 class="mt-3 text-5xl leading-[1.05] md:text-6xl">{data.occasion.name}</h1>
		<p class="mt-4 text-muted">
			{dots(
				count(data.count, 'photo or video', 'photos & videos'),
				count(data.scenes, 'memory on tape', 'memories on tape')
			)}, through the years
		</p>
	</div>
	<Slideshow title={data.occasion.name} items={allItems} scenes={allScenes} />
</section>

{#each data.byYear as group (group.year)}
	<section class="grid gap-4 border-t border-line py-8 md:grid-cols-[180px_1fr] md:gap-7">
		<h2 class="text-4xl md:text-5xl"><a href="/year/{group.year}" class="hover:text-gold">{group.year}</a></h2>
		<div class="space-y-6">
			{#if group.scenes.length}<SceneGrid scenes={group.scenes} />{/if}
			{#if group.items.length}<MediaGrid items={group.items} />{/if}
		</div>
	</section>
{:else}
	<p class="text-muted">Nothing here yet.</p>
{/each}
