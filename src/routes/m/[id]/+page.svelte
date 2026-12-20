<script lang="ts">
	import { goto } from '$app/navigation';
	import { occasionBySlug } from '#lib/occasions.ts';
	import { formatTakenAt } from '#lib/format.ts';
	import Comments from '#lib/components/Comments.svelte';
	import EditDetails from '#lib/components/EditDetails.svelte';
	import FavouriteButton from '#lib/components/FavouriteButton.svelte';
	import People from '#lib/components/People.svelte';
	import VideoPlayer from '#lib/components/VideoPlayer.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const item = $derived(data.item);
	const occasion = $derived(occasionBySlug(item.occasion));
	const year = $derived(item.taken_at?.slice(0, 4));
	// Undated photos open with the date question already showing
	let editing = $state(false);
	const showEditor = $derived(editing || !item.taken_at);

	function onkeydown(e: KeyboardEvent) {
		if (e.target instanceof Element && e.target.closest('input, textarea, select')) return;
		if (e.key === 'ArrowLeft' && data.prev) goto(`/m/${data.prev}`);
		if (e.key === 'ArrowRight' && data.next) goto(`/m/${data.next}`);
	}

	let swipe: { x: number; y: number } | null = null;
	function ontouchstart(e: TouchEvent) {
		if (e.touches.length !== 1 || (e.target instanceof Element && e.target.closest('video'))) {
			swipe = null;
			return;
		}
		swipe = { x: e.touches[0].clientX, y: e.touches[0].clientY };
	}
	function ontouchend(e: TouchEvent) {
		if (!swipe || e.changedTouches.length !== 1) return;
		const dx = e.changedTouches[0].clientX - swipe.x;
		const dy = e.changedTouches[0].clientY - swipe.y;
		swipe = null;
		if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
		if (dx < 0 && data.next) goto(`/m/${data.next}`);
		if (dx > 0 && data.prev) goto(`/m/${data.prev}`);
	}
</script>

<svelte:window {onkeydown} />
<svelte:head><title>{item.title ?? formatTakenAt(item.taken_at)}</title></svelte:head>

<div class="flex items-center justify-between pt-8">
	<a href={year ? `/year/${year}` : '/undated'} class="text-sm text-muted hover:text-ink">← Back to {year ?? 'the mystery box'}</a>
	<div class="flex gap-2">
		<a href={data.prev ? `/m/${data.prev}` : undefined} class="btn-ghost h-11! w-11! px-0! sm:h-9! sm:w-9! {data.prev ? '' : 'pointer-events-none opacity-30'}" aria-label="Previous">←</a>
		<a href={data.next ? `/m/${data.next}` : undefined} class="btn-ghost h-11! w-11! px-0! sm:h-9! sm:w-9! {data.next ? '' : 'pointer-events-none opacity-30'}" aria-label="Next">→</a>
	</div>
</div>

<figure class="mt-5">
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="relative overflow-hidden rounded-md bg-black shadow-soft" {ontouchstart} {ontouchend}>
		{#if item.kind === 'video'}
			{#key item.id}
				<VideoPlayer
					src="/files/{item.id}/video.mp4"
					poster="/files/{item.id}/large.webp"
					videoClass="max-h-[78vh] w-full bg-black"
				/>
			{/key}
		{:else}
			<div class="relative mx-auto w-fit">
				<img src="/files/{item.id}/large.webp" alt={item.title ?? ''} class="max-h-[78vh] object-contain" />
			</div>
		{/if}
	</div>
	<figcaption class="mt-6 grid gap-x-10 gap-y-4 md:grid-cols-[1fr_auto]">
		<div class="text-center md:text-left">
			<h1 class="text-4xl leading-tight md:text-5xl">{item.title ?? (item.kind === 'video' ? 'A home video' : 'A photograph')}</h1>
			<p class="mt-2 font-serif text-xl text-ink/90 md:text-2xl">
				{formatTakenAt(item.taken_at)}
				{#if occasion}<span class="text-muted"> · </span><a href="/occasion/{occasion.slug}" class="text-gold hover:text-ink">{occasion.name}</a>{/if}
			</p>
			{#if item.description}<p class="mt-3 max-w-2xl text-lg text-muted max-md:mx-auto">{item.description}</p>{/if}
			<div class="mt-5 flex justify-center md:justify-start">
				{#key item.id}<People people={data.people} media={[item.id]} />{/key}
			</div>
		</div>
		<div class="flex flex-col gap-1 text-sm text-muted md:items-end md:text-right">
			{#if item.uploader}<span>Added by {item.uploader}</span>{/if}
			{#if item.editor}<span>Details by {item.editor}</span>{/if}
			<div class="mt-3 flex flex-wrap gap-2 md:justify-end">
				{#key item.id}<FavouriteButton info={data.favourite} media={item.id} />{/key}
				{#if !showEditor}<button class="btn-ghost h-11! sm:h-9!" onclick={() => (editing = true)}>✎ Edit details</button>{/if}
				<a href="/files/{item.id}/original" class="btn-ghost h-11! sm:h-9!">Download</a>
				{#if data.canDelete}
					<form method="POST" action="?/delete" onsubmit={(e) => confirm("Delete this for everyone? This can't be undone.") || e.preventDefault()}>
						<button class="btn-ghost h-11! hover:border-red-700! hover:text-red-700 sm:h-9!">Delete</button>
					</form>
				{/if}
			</div>
		</div>
	</figcaption>
</figure>

{#if showEditor}
	<div class="mt-10">
		{#key item.id}
			<EditDetails {item} error={form?.message} onclose={() => (editing = false)} />
		{/key}
	</div>
{/if}

{#key item.id}
	<Comments initial={data.comments} media={item.id} currentUserId={data.user!.id} isAdmin={!!data.user?.is_admin} />
{/key}
