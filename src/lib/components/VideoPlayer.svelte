<script lang="ts">
	import type { Snippet } from 'svelte';
	import { formatTime } from '#lib/tapes.ts';

	let {
		src,
		poster,
		start = 0,
		end,
		autoplay = false,
		video = $bindable(),
		currentTime = $bindable(0),
		finished = $bindable(false),
		videoClass = 'aspect-[4/3] w-full bg-black',
		onloadedmetadata: onMeta,
		overlay
	}: {
		src: string;
		poster?: string;
		start?: number;
		end?: number;
		autoplay?: boolean;
		video?: HTMLVideoElement;
		currentTime?: number;
		finished?: boolean;
		videoClass?: string;
		onloadedmetadata?: () => void;
		overlay?: Snippet;
	} = $props();

	let frame = $state<HTMLElement>();
	let videoDuration = $state(0);
	let paused = $state(true);
	let muted = $state(false);
	let buffering = $state(false);
	let isFullscreen = $state(false);
	let controlsVisible = $state(true);
	let hideTimer: ReturnType<typeof setTimeout> | undefined;
	let stopAtEnd = true;

	const rangeStart = $derived(start);
	const rangeEnd = $derived(end ?? videoDuration);
	const duration = $derived(Math.max(0, rangeEnd - rangeStart));
	const elapsed = $derived(Math.max(0, Math.min(currentTime, rangeEnd || currentTime) - rangeStart));

	// Reset state whenever src or start changes (e.g. switching to next memory)
	$effect.pre(() => {
		void src;
		void start;
		currentTime = start;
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

	function handleLoadedMetadata() {
		if (!video) return;
		if (Number.isFinite(video.duration)) videoDuration = video.duration;
		if (start > 0) video.currentTime = start;
		onMeta?.();
		if (autoplay) video.play().catch(() => {});
	}

	function handleTimeUpdate() {
		if (video && end != null && stopAtEnd && currentTime >= end - 0.15) {
			video.pause();
			stopAtEnd = false;
			finished = true;
			showControls(false);
		}
	}

	function handleSeeked() {
		if (end != null && currentTime < end - 0.5) stopAtEnd = true;
	}

	function handleEnded() {
		finished = true;
		showControls(false);
	}

	function togglePlay() {
		if (!video) return;
		if (finished) {
			finished = false;
			stopAtEnd = true;
			video.currentTime = rangeStart;
			video.play().catch(() => {});
			return;
		}
		if (video.paused) {
			if (end != null && (video.currentTime < rangeStart || video.currentTime >= end - 0.15)) {
				video.currentTime = rangeStart;
			}
			video.play().catch(() => {});
		} else {
			video.pause();
		}
	}

	function onVideoClick(e: MouseEvent) {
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

<div
	bind:this={frame}
	class="relative overflow-hidden rounded-md bg-black shadow-soft select-none"
	onpointermove={(e) => e.pointerType === 'mouse' && showControls(true)}
>
	<!-- svelte-ignore a11y_media_has_caption a11y_no_noninteractive_element_interactions -->
	<video
		bind:this={video}
		bind:currentTime
		bind:paused
		bind:muted
		onloadedmetadata={handleLoadedMetadata}
		ontimeupdate={handleTimeUpdate}
		onseeked={handleSeeked}
		onended={handleEnded}
		onplay={() => {
			finished = false;
			buffering = false;
			clearTimeout(hideTimer);
			controlsVisible = false;
		}}
		onpause={() => {
			buffering = false;
			showControls(false);
		}}
		onwaiting={() => (buffering = true)}
		onplaying={() => (buffering = false)}
		oncanplay={() => (buffering = false)}
		onclick={onVideoClick}
		{src}
		{poster}
		playsinline
		preload="metadata"
		class="cursor-pointer {videoClass} {isFullscreen ? 'h-full! max-h-none! aspect-auto! object-contain' : ''}"
	></video>

	{#if buffering && !paused}
		<div class="pointer-events-none absolute inset-0 z-[2] grid place-items-center">
			<span class="rounded-full bg-black/65 px-3 py-1 font-mono text-xs text-white">Loading…</span>
		</div>
	{:else if paused && !finished}
		<button
			type="button"
			onclick={togglePlay}
			aria-label="Play video"
			class="absolute inset-0 z-[2] grid place-items-center bg-black/15 transition hover:bg-black/25"
		>
			<span class="grid h-16 w-16 place-items-center rounded-full bg-black/70 text-white shadow-lg backdrop-blur-xs">
				<svg viewBox="0 0 24 24" class="ml-1 h-7 w-7 fill-current" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
			</span>
		</button>
	{/if}

	{#if overlay}
		{@render overlay()}
	{/if}

	<div
		class="absolute inset-x-0 bottom-0 z-[4] flex items-center gap-1.5 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-2.5 pt-8 pb-2 text-white transition-opacity duration-200 sm:gap-2.5 sm:px-3.5 {controlsVisible || paused || finished ? 'opacity-100' : 'pointer-events-none opacity-0'}"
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
			class="h-8 min-w-0 flex-1 cursor-pointer accent-osd"
			min={rangeStart}
			max={rangeEnd || 1}
			step="0.25"
			value={Math.min(Math.max(currentTime, rangeStart), rangeEnd || 1)}
			oninput={(e) => {
				if (!video) return;
				finished = false;
				stopAtEnd = true;
				video.currentTime = Number(e.currentTarget.value);
				showControls(true);
			}}
			aria-label="Seek video"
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
</div>
