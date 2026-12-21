<script lang="ts">
	import { tick } from 'svelte';
	import { formatTakenAt } from '#lib/format.ts';
	import { formatTime } from '#lib/tapes.ts';
	import type { MediaItem } from '#lib/server/media.ts';
	import type { Scene } from '#lib/server/tapes.ts';

	let {
		title,
		items = [],
		scenes = [],
		label = '▶ Slideshow',
		buttonClass = 'btn-ghost h-10! px-4!'
	}: { title: string; items?: MediaItem[]; scenes?: Scene[]; label?: string; buttonClass?: string } = $props();

	type Slide =
		| { key: string; kind: 'photo'; src: string; title: string; taken_at: string | null }
		| { key: string; kind: 'video'; baseSrc: string; poster: string; title: string; taken_at: string | null; start: number; end: number | null }
		| {
				key: string;
				kind: 'scene';
				chapterId: number;
				baseSrc: string;
				poster: string;
				title: string;
				subtitle: string;
				taken_at: string | null;
				start: number;
				end: number | null;
		  };

	const baseSlides = $derived.by(() => {
		const list: Slide[] = [
			...scenes
				.filter((s) => s.start != null)
				.map((s) => ({
					key: `s-${s.id}`,
					kind: 'scene' as const,
					chapterId: s.id,
					baseSrc: `/files/${s.media_id}/video.mp4?v=${s.version ?? 0}`,
					poster: s.thumb,
					title: s.title,
					subtitle: s.tape_name,
					taken_at: s.taken_at,
					start: s.start!,
					end: s.end_at
				})),
			...items.map((m) =>
				m.kind === 'video'
					? {
							key: `m-${m.id}`,
							kind: 'video' as const,
							baseSrc: `/files/${m.id}/video.mp4`,
							poster: `/files/${m.id}/large.webp`,
							title: m.title ?? formatTakenAt(m.taken_at),
							taken_at: m.taken_at,
							start: 0,
							end: null
						}
					: {
							key: `m-${m.id}`,
							kind: 'photo' as const,
							src: `/files/${m.id}/large.webp`,
							title: m.title ?? formatTakenAt(m.taken_at),
							taken_at: m.taken_at
						}
			)
		];
		return list.sort((a, b) => (a.taken_at ?? '9999').localeCompare(b.taken_at ?? '9999'));
	});

	let open = $state(false);
	let playing = $state(true);
	let muted = $state(false);
	let shuffled = $state(false);
	let isFullscreen = $state(false);
	let buffering = $state(false);
	let toast = $state('');
	let order = $state<number[]>([]);
	let index = $state(0);
	let showHud = $state(true);
	let currentTime = $state(0);
	let videoDuration = $state(0);
	let stage = $state<HTMLElement>();
	let video = $state<HTMLVideoElement>();

	// Single persistent <video> state: prevents decoder/connection leaks and keeps mobile autoplay unlocked
	let loadedBaseSrc = '';
	let pendingSeek: number | null = null;
	let seeking = false;

	let photoTimer: ReturnType<typeof setTimeout> | undefined;
	let hudTimer: ReturnType<typeof setTimeout> | undefined;
	let toastTimer: ReturnType<typeof setTimeout> | undefined;

	const slides = $derived(order.length === baseSlides.length ? order.map((i) => baseSlides[i]) : baseSlides);
	const current = $derived(slides[index]);
	const sceneStart = $derived(current && current.kind !== 'photo' ? current.start : 0);
	const sceneEnd = $derived(current && current.kind !== 'photo' ? (current.end ?? videoDuration) : 0);
	const sceneDuration = $derived(Math.max(0, sceneEnd - sceneStart));
	const sceneElapsed = $derived(
		current && current.kind !== 'photo'
			? Math.max(0, Math.min(currentTime, sceneEnd || currentTime) - sceneStart)
			: 0
	);

	function showToast(msg: string) {
		toast = msg;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => (toast = ''), 1800);
	}

	function buildOrder(shuffle: boolean) {
		const arr = baseSlides.map((_, i) => i);
		if (shuffle) {
			for (let i = arr.length - 1; i > 0; i--) {
				const j = Math.floor(Math.random() * (i + 1));
				[arr[i], arr[j]] = [arr[j], arr[i]];
			}
		}
		order = arr;
	}

	function pingHud() {
		showHud = true;
		clearTimeout(hudTimer);
		if (playing) {
			hudTimer = setTimeout(() => (showHud = false), 3200);
		}
	}

	function playVideo() {
		if (!video) return;
		video.play().catch((err) => {
			if (err?.name === 'NotAllowedError') playing = false;
		});
	}

	function loadCurrentVideo(slide: Slide) {
		if (!video) return;
		if (slide.kind === 'photo') {
			video.pause();
			buffering = false;
			seeking = false;
			pendingSeek = null;
			return;
		}

		// Same MP4 file (e.g. another memory on the same tape): instant seek, no network reload
		if (loadedBaseSrc === slide.baseSrc && video.readyState >= 1) {
			pendingSeek = null;
			seeking = true;
			buffering = true;
			video.poster = slide.poster;
			video.currentTime = slide.start;
			if (playing) playVideo();
			return;
		}

		// Different video file: switch src cleanly on the single <video> element
		video.pause();
		loadedBaseSrc = slide.baseSrc;
		pendingSeek = slide.start;
		seeking = slide.start > 0;
		buffering = true;
		video.poster = slide.poster;
		video.src = slide.baseSrc;
		video.load();
		if (playing) playVideo();
	}

	function releaseVideo() {
		if (!video) return;
		video.pause();
		video.removeAttribute('src');
		video.load();
		loadedBaseSrc = '';
		pendingSeek = null;
		seeking = false;
		buffering = false;
	}

	async function start() {
		if (!baseSlides.length) return;
		buildOrder(shuffled);
		index = 0;
		playing = true;
		open = true;
		pingHud();
		await tick();
		stage?.requestFullscreen?.().catch(() => {});
	}

	function close() {
		releaseVideo();
		open = false;
		toast = '';
		clearTimeout(photoTimer);
		clearTimeout(hudTimer);
		clearTimeout(toastTimer);
		if (document.fullscreenElement === stage) document.exitFullscreen().catch(() => {});
	}

	function next() {
		if (!slides.length) return;
		index = (index + 1) % slides.length;
		pingHud();
	}

	function prev() {
		if (!slides.length) return;
		index = (index - 1 + slides.length) % slides.length;
		pingHud();
	}

	function togglePlay() {
		playing = !playing;
		if (video && current && current.kind !== 'photo') {
			if (playing) video.play().catch(() => {});
			else video.pause();
		}
		pingHud();
	}

	function toggleShuffle() {
		shuffled = !shuffled;
		buildOrder(shuffled);
		index = 0;
		showToast(shuffled ? 'Shuffle on' : 'Shuffle off');
		pingHud();
	}

	function toggleMute() {
		muted = !muted;
		showToast(muted ? 'Muted' : 'Unmuted');
		pingHud();
	}

	function toggleFullscreen() {
		if (document.fullscreenElement === stage) {
			document.exitFullscreen().catch(() => {});
			showToast('Exited fullscreen');
		} else if (stage?.requestFullscreen) {
			stage.requestFullscreen().catch(() => {});
			showToast('Fullscreen');
		} else if (video) {
			(video as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.();
			showToast('Fullscreen');
		}
		pingHud();
	}

	// Load/seek the persistent <video> whenever the active slide changes
	$effect(() => {
		if (!open || !current || !video) return;
		loadCurrentVideo(current);
		if (current.kind === 'scene') {
			fetch('/api/views', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ chapter: current.chapterId })
			}).catch(() => {});
		}
	});

	// Auto-advance photos after 6 seconds
	$effect(() => {
		clearTimeout(photoTimer);
		if (!open || !playing || !current || current.kind !== 'photo') return;
		photoTimer = setTimeout(next, 6000);
		return () => clearTimeout(photoTimer);
	});

	// Track fullscreen state & clean up timers/video on unmount
	$effect(() => {
		const onfs = () => (isFullscreen = document.fullscreenElement === stage);
		document.addEventListener('fullscreenchange', onfs);
		return () => {
			document.removeEventListener('fullscreenchange', onfs);
			clearTimeout(photoTimer);
			clearTimeout(hudTimer);
			clearTimeout(toastTimer);
			releaseVideo();
		};
	});

	function onloadedmetadata() {
		if (!video || !current || current.kind === 'photo') return;
		if (Number.isFinite(video.duration)) videoDuration = video.duration;
		if (pendingSeek != null) {
			const target = pendingSeek;
			pendingSeek = null;
			if (target > 0) {
				seeking = true;
				video.currentTime = target;
			} else {
				seeking = false;
			}
		}
		if (playing) playVideo();
	}

	function onseeked() {
		seeking = false;
		if (playing && video?.paused) playVideo();
	}

	function ontimeupdate() {
		if (seeking || pendingSeek != null || !video || !current || current.kind !== 'scene' || current.end == null) return;
		if (video.currentTime >= current.end - 0.2) next();
	}

	function onkeydown(e: KeyboardEvent) {
		if (!open) return;
		if (e.key === 'Escape') close();
		else if (e.key === 'ArrowRight') next();
		else if (e.key === 'ArrowLeft') prev();
		else if (e.code === 'Space') {
			e.preventDefault();
			togglePlay();
		}
	}

	let swipeX: number | null = null;
	function ontouchstart(e: TouchEvent) {
		swipeX = e.touches.length === 1 ? e.touches[0].clientX : null;
		pingHud();
	}
	function ontouchend(e: TouchEvent) {
		if (swipeX == null || e.changedTouches.length !== 1) return;
		const dx = e.changedTouches[0].clientX - swipeX;
		swipeX = null;
		if (dx < -50) next();
		else if (dx > 50) prev();
	}
</script>

<svelte:window {onkeydown} />

{#if baseSlides.length}
	<button type="button" class={buttonClass} onclick={start}>{label}</button>
{/if}

{#if open && current}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		bind:this={stage}
		class="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black text-white select-none"
		onpointermove={pingHud}
		{ontouchstart}
		{ontouchend}
	>
		<!-- Close button pinned independently in top-right so it never shifts the centered title -->
		<button
			type="button"
			onclick={close}
			aria-label="Close slideshow"
			class="absolute top-4 right-4 z-[4] grid h-11 w-11 place-items-center rounded-full bg-white/15 text-lg transition-opacity duration-300 hover:bg-white/25 {showHud ? 'opacity-100' : 'pointer-events-none opacity-0'}"
		>✕</button>

		<!-- Title & date: right above the video in portrait, dead-center top overlay in landscape -->
		<div
			class="w-full px-6 pb-3 text-center transition-opacity duration-300 landscape:pointer-events-none landscape:absolute landscape:inset-x-0 landscape:top-0 landscape:z-[3] landscape:bg-gradient-to-b landscape:from-black/85 landscape:via-black/45 landscape:to-transparent landscape:px-16 landscape:pt-4 landscape:pb-12 {showHud ? 'opacity-100' : 'pointer-events-none opacity-0'}"
		>
			<p class="mx-auto max-w-2xl font-serif text-xl leading-snug italic sm:text-2xl">{current.title}</p>
			<p class="mt-1 font-serif text-base text-white/85 sm:text-lg">
				{current.taken_at ? formatTakenAt(current.taken_at) : title}
			</p>
		</div>

		{#if current.kind === 'photo'}
			{#key current.key}
				<img src={current.src} alt={current.title} class="max-h-[62dvh] w-full object-contain landscape:h-full landscape:max-h-none" />
			{/key}
		{/if}

		<!-- Single persistent <video> element so skipping/shuffling never leaks decoders or connections -->
		<!-- svelte-ignore a11y_media_has_caption -->
		<video
			bind:this={video}
			bind:currentTime
			bind:muted
			{onloadedmetadata}
			{onseeked}
			{ontimeupdate}
			onended={next}
			onwaiting={() => (buffering = true)}
			onplaying={() => (buffering = false)}
			oncanplay={() => (buffering = false)}
			playsinline
			preload="auto"
			class="max-h-[62dvh] w-full object-contain landscape:h-full landscape:max-h-none {current.kind === 'photo' ? 'hidden' : ''}"
		></video>

		{#if buffering && current.kind !== 'photo'}
			<div class="pointer-events-none absolute inset-0 z-[2] grid place-items-center">
				<span class="rounded-full bg-black/75 px-4 py-1.5 font-mono text-xs text-white ring-1 ring-white/15">Loading…</span>
			</div>
		{/if}

		<!-- Toast feedback when toggling shuffle, mute, or fullscreen -->
		{#if toast}
			<div
				role="status"
				aria-live="polite"
				class="pointer-events-none absolute bottom-32 left-1/2 z-[4] -translate-x-1/2 rounded-full bg-black/80 px-4 py-2 text-sm font-medium text-white shadow-lg ring-1 ring-white/15 backdrop-blur-sm"
			>
				{toast}
			</div>
		{/if}

		<!-- Bottom bar: scene timer/scrubber + centered icon controls -->
		<div
			class="absolute inset-x-0 bottom-0 z-[3] bg-gradient-to-t from-black/90 via-black/55 to-transparent px-4 pt-12 pb-5 transition-opacity duration-300 sm:px-6 {showHud ? 'opacity-100' : 'pointer-events-none opacity-0'}"
		>
			{#if current.kind !== 'photo' && sceneDuration > 0}
				<div class="mx-auto mb-3 flex max-w-xl items-center gap-3 font-mono text-xs text-white/90 tabular-nums">
					<span class="w-11 text-right">{formatTime(sceneElapsed)}</span>
					<input
						type="range"
						class="h-6 min-w-0 flex-1 cursor-pointer accent-osd"
						min={sceneStart}
						max={sceneEnd}
						step="0.25"
						value={Math.min(Math.max(currentTime, sceneStart), sceneEnd)}
						oninput={(e) => {
							if (!video) return;
							video.currentTime = Number(e.currentTarget.value);
							pingHud();
						}}
						aria-label="Position in this memory"
					/>
					<span class="w-11 text-white/75">{formatTime(sceneDuration)}</span>
				</div>
			{/if}

			<div class="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
			<!-- Left: Shuffle -->
			<div class="flex items-center justify-start">
				<button
					type="button"
					onclick={toggleShuffle}
					aria-label={shuffled ? 'Turn shuffle off' : 'Turn shuffle on'}
					aria-pressed={shuffled}
					class="grid h-11 w-11 place-items-center rounded-full transition {shuffled ? 'bg-osd text-black' : 'bg-white/15 text-white hover:bg-white/25'}"
				>
					<svg viewBox="0 0 24 24" class="h-5 w-5 fill-current" aria-hidden="true">
						<path d="M10.59 9.17 5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z" />
					</svg>
				</button>
			</div>

			<!-- Center: Prev / Play-Pause / Next -->
			<div class="flex items-center justify-center gap-2.5 sm:gap-3">
				<button
					type="button"
					onclick={prev}
					aria-label="Previous memory"
					class="grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
				>
					<svg viewBox="0 0 24 24" class="h-6 w-6 fill-current" aria-hidden="true">
						<path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" />
					</svg>
				</button>
				<button
					type="button"
					onclick={togglePlay}
					aria-label={playing ? 'Pause' : 'Play'}
					class="grid h-12 w-12 place-items-center rounded-full bg-white text-black shadow-md transition hover:brightness-95"
				>
					{#if playing}
						<svg viewBox="0 0 24 24" class="h-6 w-6 fill-current" aria-hidden="true">
							<path d="M6 5h4v14H6zm8 0h4v14h-4z" />
						</svg>
					{:else}
						<svg viewBox="0 0 24 24" class="ml-0.5 h-6 w-6 fill-current" aria-hidden="true">
							<path d="M8 5v14l11-7z" />
						</svg>
					{/if}
				</button>
				<button
					type="button"
					onclick={next}
					aria-label="Next memory"
					class="grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
				>
					<svg viewBox="0 0 24 24" class="h-6 w-6 fill-current" aria-hidden="true">
						<path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
					</svg>
				</button>
			</div>

			<!-- Right: Mute & Fullscreen -->
			<div class="flex items-center justify-end gap-2">
				<button
					type="button"
					onclick={toggleMute}
					aria-label={muted ? 'Unmute' : 'Mute'}
					aria-pressed={muted}
					class="grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
				>
					{#if muted}
						<svg viewBox="0 0 24 24" class="h-5 w-5 fill-current" aria-hidden="true">
							<path d="M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.8 8.8 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a9 9 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z" />
						</svg>
					{:else}
						<svg viewBox="0 0 24 24" class="h-5 w-5 fill-current" aria-hidden="true">
							<path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
						</svg>
					{/if}
				</button>
				<button
					type="button"
					onclick={toggleFullscreen}
					aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
					class="grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
				>
					{#if isFullscreen}
						<svg viewBox="0 0 24 24" class="h-5 w-5 fill-current" aria-hidden="true">
							<path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z" />
						</svg>
					{:else}
						<svg viewBox="0 0 24 24" class="h-5 w-5 fill-current" aria-hidden="true">
							<path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z" />
						</svg>
					{/if}
				</button>
			</div>
			</div>
		</div>
	</div>
{/if}
