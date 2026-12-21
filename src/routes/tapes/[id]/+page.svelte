<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import VideoPlayer from '#lib/components/VideoPlayer.svelte';
	import { count, dots, formatDuration, formatTakenAt, tapeSpan, workText } from '#lib/format.ts';
	import { occasionBySlug } from '#lib/occasions.ts';
	import { formatTime, sceneHref, sceneThumb } from '#lib/tapes.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const tape = $derived(data.tape);
	const ready = $derived(tape.status === 'ready');
	const isOwner = $derived(!!data.user?.is_admin);

	// While the server is (re)making the recording, show how far it is, and the new one once it's done.
	let work = $derived(data.work);
	$effect(() => {
		if (!work || !tape.media_id) return;
		const timer = setInterval(async () => {
			const [row] = await fetch(`/api/status?ids=${tape.media_id}`).then((r) => r.json()).catch(() => [undefined]);
			if (row?.work) work = row.work;
			else if (row) invalidateAll();
		}, 4000);
		return () => clearInterval(timer);
	});

	let video = $state<HTMLVideoElement>();
	let now = $state(0);

	// The scene playing right now: the last one that starts before the current time.
	const playing = $derived(
		data.chapters.filter((c) => c.start != null && c.start <= now + 0.5).sort((a, b) => b.start! - a.start!)[0]?.id
	);

	let extraViews = $state<Record<number, number>>({});

	function play(c: { id: number; start: number | null }) {
		if (!video || c.start == null) return;
		video.currentTime = c.start;
		video.play();
		if (innerWidth < 1024) video.scrollIntoView({ behavior: 'smooth', block: 'center' });
		fetch('/api/views', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ chapter: c.id })
		})
			.then((r) => (r.ok ? r.json() : null))
			.then((res) => {
				if (res?.views != null) extraViews = { ...extraViews, [c.id]: res.views };
			})
			.catch(() => {});
	}

	// Links from the timeline say where to start: /tapes/3?t=754
	function onloadedmetadata() {
		const t = Number(page.url.searchParams.get('t'));
		if (t && video) video.currentTime = t;
		if (page.url.searchParams.has('play')) video?.play().catch(() => {});
	}

	const scans = $derived(
		[
			tape.sleeve_scan && { side: 'sleeve', v: tape.sleeve_scan, alt: 'The box' },
			tape.sticker_scan && { side: 'sticker', v: tape.sticker_scan, alt: 'The cassette label' }
		].filter((s) => !!s)
	);
</script>

<svelte:head><title>{tape.name}</title></svelte:head>

<div class="pt-8"><a href="/tapes" class="text-sm text-muted hover:text-ink">← The tape shelf</a></div>

<!-- Header: centered tape title and dates -->
<header class="mt-6 flex flex-col items-center text-center">
	<p class="eyebrow">Tape</p>
	<h1 class="mt-2 text-4xl leading-[1.05] md:text-5xl">{tape.name}</h1>
	{#if tapeSpan(tape)}<p class="mt-2 font-serif text-2xl text-ink/80 italic">{tapeSpan(tape)}</p>{/if}
	<p class="mono mt-2 text-muted">
		{dots(ready ? formatDuration(tape.duration) : '', count(data.chapters.length, 'memory', 'memories'))}
	</p>
	{#if ready && work}<p class="mt-2 text-sm text-accent">Being worked on: {workText(work)}. You can keep watching meanwhile.</p>{/if}
	{#if isOwner}
		<a href="/tapes/{tape.id}/edit" class="btn-ghost mt-5 h-10! px-4!">✎ Edit tape & labels</a>
	{/if}
</header>

<div class="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
	<!-- The recording -->
	<figure class="lg:sticky lg:top-24">
		{#if ready}
			<VideoPlayer
				bind:video
				bind:currentTime={now}
				{onloadedmetadata}
				src="/files/{tape.media_id}/video.mp4?v={tape.version ?? 0}"
				poster="/files/{tape.media_id}/large.webp?v={tape.version ?? 0}"
			/>
		{:else}
			<div class="scanlines relative flex aspect-[4/3] flex-col items-center justify-center gap-3 overflow-hidden rounded-md bg-black p-8 text-center text-white/75 shadow-soft">
				<span class="osd top-5 left-6 text-[13px]">{tape.status === 'processing' ? 'REW ◀◀' : 'STOP ■'}</span>
				<p class="font-mono text-sm tracking-[0.3em] text-white">
					{tape.status === 'processing' ? 'GETTING READY…' : 'NO SIGNAL'}
				</p>
				<p class="max-w-sm text-sm">
					{#if tape.status === 'processing'}
						The recording is being made web-sized. A two-hour tape takes a while — check back later.
						{#if work}<span class="mt-2 block font-mono text-xs">{workText(work)}</span>{/if}
					{:else}
						Once the tape is recorded, upload it on <a href="/upload" class="underline">Add memories</a>, then pick it under
						<a href="/tapes/{tape.id}/edit" class="underline">Edit tape</a>.
					{/if}
				</p>
			</div>
		{/if}
	</figure>

	<!-- What's written on the box, as a notebook page: tap a line to jump there -->
	<section class="card p-0! overflow-hidden" aria-label="Memories on this tape">
		<div class="flex items-baseline justify-between border-b border-line px-5 py-4">
			<h2 class="text-2xl">On this tape</h2>
			<span class="mono text-[11px]! text-muted">{count(data.chapters.length, 'memory', 'memories')}</span>
		</div>
		{#if data.chapters.length}
			<ol>
				{#each data.chapters as c (c.id)}
					{@const occasion = occasionBySlug(c.occasion)}
					{@const canPlay = ready && c.start != null}
					<li class="flex items-stretch border-b border-line last:border-0">
						<button
							class="group flex min-w-0 flex-1 items-start gap-3.5 px-4 py-3 text-left transition sm:px-5 {playing === c.id ? 'bg-surface-2' : canPlay ? 'hover:bg-surface-2' : 'cursor-default'}"
							disabled={!canPlay}
							onclick={() => play(c)}
						>
							{#if canPlay && tape.media_id != null}
								<span class="aspect-[4/3] w-20 shrink-0 overflow-hidden rounded bg-surface-2 sm:w-24">
									<img
										src={sceneThumb({ ...c, media_id: tape.media_id, version: tape.version })}
										alt=""
										loading="lazy"
										class="h-full w-full object-cover"
									/>
								</span>
							{:else}
								<span class="w-12 shrink-0 pt-1 font-mono text-xs text-muted">
									{c.start != null ? formatTime(c.start) : '–'}
								</span>
							{/if}
							<span class="min-w-0 flex-1">
								<span class="block font-serif text-lg leading-snug italic sm:text-xl">{c.title}</span>
								{#if c.taken_at}
									<span class="mt-1 block text-xs text-muted">{formatTakenAt(c.taken_at)}</span>
								{/if}
								{#if occasion || (extraViews[c.id] ?? c.views) > 0}
									<span class="mt-0.5 block text-xs text-muted">
										{#if occasion}<span class="text-gold">{occasion.name}</span>{/if}
										{#if occasion && (extraViews[c.id] ?? c.views) > 0} · {/if}
										{#if (extraViews[c.id] ?? c.views) > 0}{count(extraViews[c.id] ?? c.views, 'view')}{/if}
									</span>
								{/if}
							</span>
						</button>
						{#if canPlay}
							<a href={sceneHref(c)} class="flex shrink-0 items-center self-stretch px-4 text-muted hover:bg-surface-2 hover:text-ink" title="Just this memory, on its own page" aria-label="Open “{c.title}” on its own">⤢</a>
						{/if}
					</li>
				{/each}
			</ol>
		{:else}
			<p class="px-5 py-6 text-muted">
				{#if isOwner}
					<a href="/tapes/{tape.id}/edit" class="link">Write down what's on this tape</a> — each line becomes a memory.
				{:else}
					No memories listed on this tape yet.
				{/if}
			</p>
		{/if}
	</section>
</div>

<!-- The labels as Mom wrote them -->
{#if scans.length}
	<section class="mt-20">
		<p class="eyebrow">In her handwriting</p>
		<h2 class="mt-1.5 text-4xl">The labels, as they were written</h2>
		<div class="mt-8 flex flex-wrap items-start gap-8">
			{#each scans as scan (scan.side)}
				<a
					href="/tapes/{tape.id}/scan/{scan.side}?v={scan.v}"
					target="_blank"
					class="group max-w-md"
				>
					<img src="/tapes/{tape.id}/scan/{scan.side}?v={scan.v}" alt={scan.alt} class="max-h-[32rem] w-auto rounded-[3px] shadow-soft transition group-hover:-translate-y-1" />
					<p class="mono mt-3 text-[11px]! text-muted">{scan.alt}</p>
				</a>
			{/each}
		</div>
	</section>
{:else if isOwner}
	<p class="mt-16 text-sm text-muted">
		Got the box? <a href="/tapes/{tape.id}/edit" class="link">Add a scan of the labels</a> — handwriting is part of the memory.
	</p>
{/if}
