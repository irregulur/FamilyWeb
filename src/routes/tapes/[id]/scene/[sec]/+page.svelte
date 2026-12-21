<script lang="ts">
	import { page } from '$app/state';
	import { count, formatDuration, formatTakenAt } from '#lib/format.ts';
	import Comments from '#lib/components/Comments.svelte';
	import FavouriteButton from '#lib/components/FavouriteButton.svelte';
	import People from '#lib/components/People.svelte';
	import VideoPlayer from '#lib/components/VideoPlayer.svelte';
	import { occasionBySlug } from '#lib/occasions.ts';
	import { sceneHref, sceneThumb } from '#lib/tapes.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const tape = $derived(data.tape);
	const clip = $derived(data.clip);
	const occasion = $derived(occasionBySlug(clip.occasion));

	let video = $state<HTMLVideoElement>();
	let finished = $state(false);

	function replay() {
		if (!video) return;
		finished = false;
		video.currentTime = clip.start;
		video.play().catch(() => {});
	}
</script>

<svelte:head><title>{clip.title}</title></svelte:head>

<div class="pt-8"><a href="/tapes/{tape.id}" class="text-sm text-muted hover:text-ink">← {tape.name}</a></div>

<header class="mt-6 text-center md:text-left">
	<p class="eyebrow">A memory on tape</p>
	<h1 class="mt-2 text-4xl leading-[1.08] md:text-5xl">{clip.title}</h1>
	{#if clip.taken_at}
		<p class="mt-3 font-serif text-xl text-ink/90 md:text-2xl">{formatTakenAt(clip.taken_at)}</p>
	{/if}
	<p class="mono mt-2 text-muted">
		{formatDuration(clip.end - clip.start)}
		{#if occasion}· <a href="/occasion/{occasion.slug}" class="hover:text-ink">{occasion.name}</a>{/if}
		· {count(data.views, 'view')}
	</p>
	<div class="mt-5 flex justify-center md:justify-start">
		{#key clip.id}<People people={data.people} chapter={clip.id} />{/key}
	</div>
</header>

<div class="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
	<div>
		{#key clip.id}
			<VideoPlayer
				bind:video
				bind:finished
				src="/files/{tape.media_id}/video.mp4?v={tape.version ?? 0}#t={clip.start}"
				poster={sceneThumb({ ...clip, media_id: tape.media_id, version: tape.version })}
				start={clip.start}
				end={clip.end}
				autoplay={page.url.searchParams.has('play')}
			>
				{#snippet overlay()}
					{#if finished}
						<div class="absolute inset-x-0 bottom-16 z-[3] flex flex-wrap items-center justify-center gap-3 px-4">
							{#if data.next}
								<a href={sceneHref(data.next) + '?play'} class="btn">Next: {data.next.title} →</a>
							{/if}
							<button type="button" class="btn-ghost bg-bg!" onclick={replay}>↺ Again</button>
						</div>
					{/if}
				{/snippet}
			</VideoPlayer>
		{/key}
	</div>

	<aside class="space-y-3 text-sm">
		{#key clip.id}<FavouriteButton info={data.favourite} chapter={clip.id} full />{/key}
		<a href="/tapes/{tape.id}?t={Math.floor(clip.start)}&play" class="btn-ghost w-full">Watch the whole tape from here</a>
		<a href="{sceneHref(clip)}/download" class="btn-ghost w-full" download>⬇ Save this memory as a video</a>
		{#if data.user?.is_admin}
			<a href="/tapes/{tape.id}/edit#scene-{clip.id}" class="btn-ghost w-full">✎ Change this memory’s start or end</a>
		{/if}
		<nav class="grid grid-cols-2 gap-3 pt-4">
			{#each [{ c: data.prev, label: '← Before' }, { c: data.next, label: 'After →' }] as { c, label } (label)}
				{#if c}
					<a href={sceneHref(c)} class="group block">
						<div class="tile scanlines aspect-[4/3]"><img src={sceneThumb({ ...c, media_id: tape.media_id, version: tape.version })} alt="" loading="lazy" /></div>
						<p class="mono mt-1.5 text-[11px]! text-muted">{label}</p>
						<p class="truncate font-serif text-base leading-tight italic">{c.title}</p>
					</a>
				{:else}
					<span></span>
				{/if}
			{/each}
		</nav>
	</aside>
</div>

{#key clip.id}
	<Comments initial={data.comments} chapter={clip.id} currentUserId={data.user!.id} isAdmin={!!data.user?.is_admin} />
{/key}
