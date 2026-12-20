<script lang="ts">
	import { tick } from 'svelte';
	import { formatTakenAt, stamp } from '#lib/format.ts';
	import type { MediaItem } from '#lib/server/media.ts';
	import type { Scene } from '#lib/server/tapes.ts';

	let {
		title,
		items = [],
		scenes = []
	}: { title: string; items?: MediaItem[]; scenes?: Scene[] } = $props();

	type Slide =
		| { key: string; kind: 'photo'; src: string; title: string; taken_at: string | null }
		| { key: string; kind: 'video'; src: string; poster: string; title: string; taken_at: string | null }
		| {
				key: string;
				kind: 'scene';
				src: string;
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
					src: `/files/${s.media_id}/video.mp4?v=${s.version ?? 0}#t=${s.start}`,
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
							src: `/files/${m.id}/video.mp4`,
							poster: `/files/${m.id}/large.webp`,
							title: m.title ?? formatTakenAt(m.taken_at),
							taken_at: m.taken_at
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
	let order = $state<number[]>([]);
	let index = $state(0);
	let showHud = $state(true);
	let stage = $state<HTMLElement>();
	let video = $state<HTMLVideoElement>();

	let photoTimer: ReturnType<typeof setTimeout> | undefined;
	let hudTimer: ReturnType<typeof setTimeout> | undefined;

	const slides = $derived(order.length === baseSlides.length ? order.map((i) => baseSlides[i]) : baseSlides);
	const current = $derived(slides[index]);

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
		open = false;
		clearTimeout(photoTimer);
		clearTimeout(hudTimer);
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
		if (video) {
			if (playing) video.play().catch(() => {});
			else video.pause();
		}
		pingHud();
	}

	function toggleShuffle() {
		shuffled = !shuffled;
		buildOrder(shuffled);
		index = 0;
		pingHud();
	}

	function toggleFullscreen() {
		if (document.fullscreenElement === stage) document.exitFullscreen().catch(() => {});
		else stage?.requestFullscreen?.().catch(() => {});
		pingHud();
	}

	// Auto-advance photos after 6 seconds
	$effect(() => {
		clearTimeout(photoTimer);
		if (!open || !playing || !current || current.kind !== 'photo') return;
		photoTimer = setTimeout(next, 6000);
		return () => clearTimeout(photoTimer);
	});

	// Clean up timers on unmount
	$effect(() => () => {
		clearTimeout(photoTimer);
		clearTimeout(hudTimer);
	});

	function onloadedmetadata() {
		if (!video || !current) return;
		if (current.kind === 'scene') video.currentTime = current.start;
		if (playing) video.play().catch(() => {});
	}

	function ontimeupdate() {
		if (!video || !current || current.kind !== 'scene' || current.end == null) return;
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
	<button type="button" class="btn-ghost h-10! px-4!" onclick={start}>▶ Slideshow</button>
{/if}

{#if open && current}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		bind:this={stage}
		class="fixed inset-0 z-50 flex items-center justify-center bg-black text-white select-none"
		onpointermove={pingHud}
		{ontouchstart}
		{ontouchend}
	>
		{#key current.key}
			{#if current.kind === 'photo'}
				<img src={current.src} alt={current.title} class="h-full w-full object-contain" />
			{:else}
				<!-- svelte-ignore a11y_media_has_caption -->
				<video
					bind:this={video}
					bind:muted
					{onloadedmetadata}
					{ontimeupdate}
					onended={next}
					src={current.src}
					poster={current.poster}
					playsinline
					autoplay={playing}
					class="h-full w-full object-contain"
				></video>
			{/if}
		{/key}

		<!-- Camcorder date stamp -->
		{#if current.taken_at}
			<span class="stamp always right-6! bottom-20! z-[2] text-base!">{stamp(current.taken_at)}</span>
		{/if}

		<!-- Top bar -->
		<div
			class="absolute inset-x-0 top-0 z-[3] flex items-center justify-between gap-4 bg-gradient-to-b from-black/80 to-transparent px-5 pt-4 pb-10 transition-opacity duration-300 {showHud ? 'opacity-100' : 'pointer-events-none opacity-0'}"
		>
			<div class="min-w-0">
				<p class="font-mono text-xs tracking-wider text-white/70 uppercase">{title} · {index + 1} / {slides.length}</p>
				<p class="truncate font-serif text-xl italic sm:text-2xl">{current.title}</p>
			</div>
			<button
				type="button"
				onclick={close}
				aria-label="Close slideshow"
				class="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/15 text-lg hover:bg-white/25"
			>✕</button>
		</div>

		<!-- Bottom controls -->
		<div
			class="absolute inset-x-0 bottom-0 z-[3] flex flex-wrap items-center justify-center gap-2 bg-gradient-to-t from-black/85 to-transparent px-4 pt-10 pb-5 transition-opacity duration-300 {showHud ? 'opacity-100' : 'pointer-events-none opacity-0'}"
		>
			<button type="button" onclick={prev} class="h-11 rounded-full bg-white/15 px-4 text-sm font-medium hover:bg-white/25" aria-label="Previous">← Prev</button>
			<button type="button" onclick={togglePlay} class="h-11 rounded-full bg-white px-5 text-sm font-semibold text-black hover:brightness-95">
				{playing ? '❚❚ Pause' : '▶ Play'}
			</button>
			<button type="button" onclick={next} class="h-11 rounded-full bg-white/15 px-4 text-sm font-medium hover:bg-white/25" aria-label="Next">Next →</button>
			<button
				type="button"
				onclick={toggleShuffle}
				class="h-11 rounded-full px-4 text-sm font-medium {shuffled ? 'bg-osd text-black' : 'bg-white/15 hover:bg-white/25'}"
			>Shuffle</button>
			<button type="button" onclick={() => (muted = !muted)} class="h-11 rounded-full bg-white/15 px-4 text-sm font-medium hover:bg-white/25">
				{muted ? 'Unmute' : 'Mute'}
			</button>
			<button type="button" onclick={toggleFullscreen} class="hidden h-11 rounded-full bg-white/15 px-4 text-sm font-medium hover:bg-white/25 sm:inline-flex sm:items-center">
				Fullscreen
			</button>
		</div>
	</div>
{/if}
