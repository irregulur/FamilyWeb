<script lang="ts">
	import { page } from '$app/state';
	import { dots, formatDuration, formatTakenAt, osdDate } from '#lib/format.ts';
	import Comments from '#lib/components/Comments.svelte';
	import FavouriteButton from '#lib/components/FavouriteButton.svelte';
	import People from '#lib/components/People.svelte';
	import { occasionBySlug } from '#lib/occasions.ts';
	import { formatTime, sceneHref, sceneThumb } from '#lib/tapes.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const tape = $derived(data.tape);
	const clip = $derived(data.clip);
	const occasion = $derived(occasionBySlug(clip.occasion));
	let frame = $state<HTMLElement>();
	let video = $state<HTMLVideoElement>();
	let now = $state(0);
	const duration = $derived(Math.max(0, clip.end - clip.start));
	const elapsed = $derived(Math.max(0, Math.min(now, clip.end) - clip.start));
	let paused = $state(true);
	let muted = $state(false);
	let buffering = $state(false);
	let isFullscreen = $state(false);
	let controlsVisible = $state(true);
	let hideTimer: ReturnType<typeof setTimeout> | undefined;

	// Plays the scene and stops where the next one starts.
	let stopAtEnd = true;
	let finished = $state(false);
	// Going to the next scene keeps this page, so start fresh
	$effect.pre(() => {
		now = clip.start;
		paused = true;
		buffering = false;
		stopAtEnd = true;
		finished = false;
		controlsVisible = true;
	});

	$effect(() => {
		const onfs = () => (isFullscreen = document.fullscreenElement === frame);
		document.addEventListener('fullscreenchange', onfs);
		return () => {
			document.removeEventListener('fullscreenchange', onfs);
			clearTimeout(hideTimer);
		};
	});

	function showControls(autoHide = true) {
		controlsVisible = true;
		clearTimeout(hideTimer);
		if (autoHide && !paused) {
			hideTimer = setTimeout(() => {
				if (!paused) controlsVisible = false;
			}, 3000);
		}
	}

	function onloadedmetadata() {
		if (!video) return;
		video.currentTime = clip.start;
		if (page.url.searchParams.has('play')) video.play().catch(() => {});
	}
	function ontimeupdate() {
		if (video && stopAtEnd && now >= clip.end - 0.15) {
			video.pause();
			stopAtEnd = false;
			finished = true;
			showControls(false);
		}
	}
	function onseeked() {
		if (now < clip.end - 0.5) stopAtEnd = true;
	}
	function from(t: number) {
		if (!video) return;
		finished = false;
		stopAtEnd = true;
		video.currentTime = t;
		video.play().catch(() => {});
	}
	function togglePlay() {
		if (!video) return;
		if (finished) return from(clip.start);
		if (video.paused) {
			if (video.currentTime < clip.start || video.currentTime >= clip.end - 0.15) {
				video.currentTime = clip.start;
			}
			video.play().catch(() => {});
		} else {
			video.pause();
		}
	}
	function onVideoClick(e: MouseEvent) {
		// On touch devices, first tap reveals hidden controls instead of pausing right away
		if (!paused && !controlsVisible) {
			e.stopPropagation();
			showControls(true);
			return;
		}
		togglePlay();
	}
	function toggleMute() {
		if (!video) return;
		video.muted = !video.muted;
		muted = video.muted;
		showControls(true);
	}
	function toggleFullscreen() {
		if (document.fullscreenElement === frame) {
			document.exitFullscreen().catch(() => {});
		} else if (frame?.requestFullscreen) {
			frame.requestFullscreen().catch(() => {});
		} else if (video) {
			// iOS Safari fallback
			(video as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.();
		}
		showControls(true);
	}
	function onkeydown(e: KeyboardEvent) {
		if (e.target instanceof Element && e.target.closest('input, textarea, select, button, a')) return;
		if (e.code === 'Space') {
			e.preventDefault();
			togglePlay();
		}
	}
</script>

<svelte:window {onkeydown} />
<svelte:head><title>{clip.title}</title></svelte:head>

<div class="pt-8"><a href="/tapes/{tape.id}" class="text-sm text-muted hover:text-ink">← {tape.name}</a></div>

<header class="mt-6">
	<p class="eyebrow">A scene on tape</p>
	<h1 class="mt-2 text-4xl leading-[1.05] md:text-5xl">{clip.title}</h1>
	<p class="mono mt-3 text-muted">
		{dots(clip.taken_at ? formatTakenAt(clip.taken_at) : '', formatDuration(clip.end - clip.start))}
		{#if occasion}· <a href="/occasion/{occasion.slug}" class="hover:text-ink">{occasion.name}</a>{/if}
	</p>
	<div class="mt-5">
		{#key clip.id}<People people={data.people} chapter={clip.id} />{/key}
	</div>
</header>

<div class="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
	<div>
		<figure
			bind:this={frame}
			class="screen relative overflow-hidden rounded-md bg-black shadow-soft select-none"
			onpointermove={(e) => e.pointerType === 'mouse' && showControls(true)}
		>
			{#key clip.id}
			<!-- svelte-ignore a11y_media_has_caption a11y_no_noninteractive_element_interactions -->
			<video
				bind:this={video}
				bind:currentTime={now}
				bind:paused
				bind:muted
				{onloadedmetadata}
				{ontimeupdate}
				{onseeked}
				onplay={() => {
					finished = false;
					buffering = false;
					showControls(true);
				}}
				onpause={() => {
					buffering = false;
					showControls(false);
				}}
				onwaiting={() => (buffering = true)}
				onplaying={() => (buffering = false)}
				oncanplay={() => (buffering = false)}
				onclick={onVideoClick}
				src="/files/{tape.media_id}/video.mp4?v={tape.version ?? 0}#t={clip.start}"
				poster={sceneThumb({ ...clip, media_id: tape.media_id, version: tape.version })}
				playsinline
				preload="metadata"
				class="aspect-[4/3] w-full cursor-pointer bg-black {isFullscreen ? 'h-full! aspect-auto! object-contain' : ''}"
			></video>
			{/key}
			{#if clip.taken_at}<span class="osd date top-4 left-5 text-[13px]">{osdDate(clip.taken_at)}</span>{/if}

			{#if buffering && !paused}
				<div class="pointer-events-none absolute inset-0 z-[2] grid place-items-center">
					<span class="rounded-full bg-black/65 px-3 py-1 font-mono text-xs text-white">Loading…</span>
				</div>
			{:else if paused && !finished}
				<button
					type="button"
					onclick={togglePlay}
					aria-label="Play scene"
					class="absolute inset-0 z-[2] grid place-items-center bg-black/15 transition hover:bg-black/25"
				>
					<span class="grid h-16 w-16 place-items-center rounded-full bg-black/70 text-white shadow-lg backdrop-blur-xs">
						<svg viewBox="0 0 24 24" class="ml-1 h-7 w-7 fill-current" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
					</span>
				</button>
			{/if}

			{#if finished}
				<div class="absolute inset-x-0 bottom-16 z-[3] flex flex-wrap items-center justify-center gap-3 px-4">
					{#if data.next}
						<a href={sceneHref(data.next) + '?play'} class="btn">Next: {data.next.title} →</a>
					{/if}
					<button type="button" class="btn-ghost bg-bg!" onclick={() => from(clip.start)}>↺ Again</button>
				</div>
			{/if}

			<!-- Custom scene-only controls (replaces native controls so there is only one timeline) -->
			<div
				class="controls absolute inset-x-0 bottom-0 z-[4] flex items-center gap-1.5 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-2.5 pt-8 pb-2 text-white transition-opacity duration-200 sm:gap-2.5 sm:px-3.5 {controlsVisible || paused || finished ? 'opacity-100' : 'pointer-events-none opacity-0'}"
			>
				<button
					type="button"
					onclick={togglePlay}
					aria-label={paused ? 'Play' : 'Pause'}
					class="grid h-10 w-10 shrink-0 place-items-center rounded-full transition hover:bg-white/15"
				>
					{#if paused}
						<svg viewBox="0 0 24 24" class="ml-0.5 h-5 w-5 fill-current" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
					{:else}
						<svg viewBox="0 0 24 24" class="h-5 w-5 fill-current" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z" /></svg>
					{/if}
				</button>

				<span class="shrink-0 font-mono text-[11px] tabular-nums sm:text-xs">{formatTime(elapsed)}</span>

				<input
					type="range"
					class="scrubber h-8 min-w-0 flex-1 cursor-pointer accent-osd"
					min={clip.start}
					max={clip.end}
					step="0.25"
					value={Math.min(Math.max(now, clip.start), clip.end)}
					oninput={(e) => {
						if (!video) return;
						finished = false;
						stopAtEnd = true;
						video.currentTime = Number(e.currentTarget.value);
						showControls(true);
					}}
					aria-label="Seek within this scene"
				/>

				<span class="shrink-0 font-mono text-[11px] text-white/80 tabular-nums sm:text-xs">{formatTime(duration)}</span>

				<button
					type="button"
					onclick={toggleMute}
					aria-label={muted ? 'Unmute' : 'Mute'}
					class="grid h-10 w-10 shrink-0 place-items-center rounded-full transition hover:bg-white/15"
				>
					{#if muted}
						<svg viewBox="0 0 24 24" class="h-5 w-5 fill-current" aria-hidden="true"><path d="M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.8 8.8 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a9 9 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z" /></svg>
					{:else}
						<svg viewBox="0 0 24 24" class="h-5 w-5 fill-current" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" /></svg>
					{/if}
				</button>

				<button
					type="button"
					onclick={toggleFullscreen}
					aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
					class="grid h-10 w-10 shrink-0 place-items-center rounded-full transition hover:bg-white/15"
				>
					{#if isFullscreen}
						<svg viewBox="0 0 24 24" class="h-5 w-5 fill-current" aria-hidden="true"><path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z" /></svg>
					{:else}
						<svg viewBox="0 0 24 24" class="h-5 w-5 fill-current" aria-hidden="true"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z" /></svg>
					{/if}
				</button>
			</div>
		</figure>
	</div>

	<aside class="space-y-3 text-sm">
		{#key clip.id}<FavouriteButton info={data.favourite} chapter={clip.id} full />{/key}
		<a href="/tapes/{tape.id}?t={Math.floor(clip.start)}&play" class="btn-ghost w-full">Watch the whole tape from here</a>
		<a href="{sceneHref(clip)}/download" class="btn-ghost w-full" download>⬇ Save this scene as a video</a>
		<a href="/tapes/{tape.id}/edit#scene-{clip.id}" class="btn-ghost w-full">✎ Change this scene’s start or end</a>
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

<style>
	.screen .date {
		z-index: 2;
		color: var(--osd);
		text-shadow:
			0 0 8px rgb(255 140 0 / 0.55),
			1px 1px 0 rgb(0 0 0 / 0.6);
	}
</style>
