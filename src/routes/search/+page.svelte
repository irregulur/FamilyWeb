<script lang="ts">
	import MediaGrid from '#lib/components/MediaGrid.svelte';
	import SceneGrid from '#lib/components/SceneGrid.svelte';
	import { count } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const total = $derived(data.people.length + data.tapes.length + data.scenes.length + data.items.length);
</script>

<svelte:head><title>{data.query ? `Search: ${data.query}` : 'Search'}</title></svelte:head>

<section class="pt-12 pb-8 md:pt-16">
	<p class="eyebrow">Find a memory</p>
	<h1 class="mt-3 text-5xl leading-[1.05] md:text-6xl">Search</h1>
	<form method="GET" action="/search" class="mt-6 flex max-w-xl gap-2">
		<input
			class="field"
			type="search"
			name="q"
			value={data.query}
			placeholder="Search titles, people, stories, or a year (e.g. 1994, bike, Mom)…"
			aria-label="Search memories"
		/>
		<button class="btn shrink-0">Search</button>
	</form>
</section>

{#if data.query}
	{#if !total}
		<p class="border-t border-line pt-8 text-muted">Nothing matched “{data.query}”. Try a person’s name, a year, or a word from a title or story.</p>
	{:else}
		{#if data.year}
			<p class="mb-6 text-sm text-muted">
				Looking for everything from {data.year}? <a href="/year/{data.year}" class="link">Open the {data.year} page →</a>
			</p>
		{/if}

		{#if data.people.length}
			<section class="border-t border-line py-6">
				<p class="eyebrow mb-3">People</p>
				<div class="flex flex-wrap gap-2">
					{#each data.people as p (p.id)}
						<a href="/people/{p.id}" class="btn-ghost h-10! px-4!">{p.name}</a>
					{/each}
				</div>
			</section>
		{/if}

		{#if data.tapes.length}
			<section class="border-t border-line py-6">
				<p class="eyebrow mb-3">Tapes</p>
				<div class="flex flex-wrap gap-2">
					{#each data.tapes as t (t.id)}
						<a href="/tapes/{t.id}" class="btn-ghost h-10! px-4!">📼 {t.name}</a>
					{/each}
				</div>
			</section>
		{/if}

		{#if data.scenes.length}
			<section class="border-t border-line py-8">
				<div class="mb-5 flex items-baseline justify-between">
					<h2 class="text-3xl">Memories on tape</h2>
					<span class="mono text-muted">{count(data.scenes.length, 'memory', 'memories')}</span>
				</div>
				<SceneGrid scenes={data.scenes} />
			</section>
		{/if}

		{#if data.items.length}
			<section class="border-t border-line py-8">
				<div class="mb-5 flex items-baseline justify-between">
					<h2 class="text-3xl">Photos &amp; videos</h2>
					<span class="mono text-muted">{count(data.items.length, 'memory', 'memories')}</span>
				</div>
				<MediaGrid items={data.items} />
			</section>
		{/if}
	{/if}
{/if}
