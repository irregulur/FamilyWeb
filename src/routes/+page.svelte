<script lang="ts">
	import Cassette from '#lib/components/Cassette.svelte';
	import Slideshow from '#lib/components/Slideshow.svelte';
	import { OCCASIONS, occasionBySlug } from '#lib/occasions.ts';
	import { count, dots, formatDuration, formatTakenAt, tapeSpan } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const s = $derived(data.settings);
	const photos = $derived(data.totals.all_ - data.totals.videos);
	const first = $derived(data.years[0]?.year);
	const last = $derived(data.years.at(-1)?.year);
	const empty = $derived(!data.totals.all_ && !data.years.length && !data.tapes.length);

	const shownOccasions = $derived(OCCASIONS.filter((o) => data.occasions[o.slug]));

	const f = $derived(data.featured);
	const fCaption = $derived(f ? f.title || dots(occasionBySlug(f.occasion)?.name ?? '', String(f.taken_at?.slice(0, 4) ?? '')) : '');

	const dedications = $derived(
		[
			{ label: s.dedication_label, text: s.dedication, from: s.dedication_from },
			{ label: s.dedication_2_label, text: s.dedication_2, from: s.dedication_2_from }
		].filter((d) => d.text)
	);

	// Group years into visual decade chapters ("The 1980s", "The 1990s"…)
	const decadeChapters = $derived.by(() => {
		const map = new Map<number, typeof data.years>();
		for (const y of data.years) {
			const d = Math.floor(y.year / 10) * 10;
			const list = map.get(d) ?? [];
			list.push(y);
			map.set(d, list);
		}
		return [...map.entries()].map(([decade, ys]) => {
			const totalItems = ys.reduce((n, y) => n + y.count, 0);
			const totalScenes = ys.reduce((n, y) => n + y.scenes, 0);
			const cover = ys.flatMap((y) => y.strip)[0] ?? null;
			return { decade, years: ys, totalItems, totalScenes, cover, href: `/year/${ys[0].year}` };
		});
	});

	const summaryLine = $derived(
		dots(
			count(photos, 'photo'),
			count(data.totals.videos, 'video'),
			count(data.tapes.length, 'tape'),
			count(data.christmases, 'Christmas', 'Christmases')
		)
	);
	// Combined list for the centered, swipeable "On This Day" carousel
	const onThisDayList = $derived([
		...data.onThisDay.scenes.map((sc) => ({
			key: `s-${sc.id}`,
			href: sc.href,
			src: sc.thumb,
			title: sc.title,
			meta: dots(sc.tape_name, sc.taken_at ? formatTakenAt(sc.taken_at) : ''),
			badge: (sc.start != null && sc.end_at != null && `▶ ${formatDuration(sc.end_at - sc.start)}`) || '▶ PLAY',
			scene: true
		})),
		...data.onThisDay.items.map((m) => ({
			key: `m-${m.id}`,
			href: `/m/${m.id}`,
			src: `/files/${m.id}/large.webp`,
			title: m.title ?? formatTakenAt(m.taken_at),
			meta: m.taken_at ? formatTakenAt(m.taken_at) : '',
			badge: m.kind === 'video' ? `▶ ${formatDuration(m.duration)}` : '',
			scene: false
		}))
	]);

	let otdTrack = $state<HTMLElement>();
	let otdIndex = $state(0);

	function onOtdScroll() {
		if (!otdTrack || !otdTrack.clientWidth) return;
		otdIndex = Math.round(otdTrack.scrollLeft / otdTrack.clientWidth);
	}

	function goOtd(i: number) {
		if (!otdTrack || !onThisDayList.length) return;
		const next = (i + onThisDayList.length) % onThisDayList.length;
		otdIndex = next;
		otdTrack.scrollTo({ left: next * otdTrack.clientWidth, behavior: 'smooth' });
	}
</script>

<!-- Bookplate cover: title, actions, and both dedication notes front-and-center -->
<section class="relative mt-6 rounded-2xl border border-line bg-surface px-5 py-8 text-center shadow-soft md:mt-10 md:px-10 md:py-12">
	<div class="pointer-events-none absolute inset-2 rounded-xl border border-line/70 md:inset-3" aria-hidden="true"></div>
	<div class="relative z-[1]">
		<p class="eyebrow">{first ? `Home movies & photographs · ${first === last ? first : `${first} — ${last}`}` : 'Home movies & photographs'}</p>
		<h1 class="mt-3 text-[clamp(34px,5vw,56px)] leading-[1.05]">
			{s.headline}{#if s.headline_italic}<br /><em class="text-muted">{s.headline_italic}</em>{/if}
		</h1>
		<p class="mx-auto mt-4 max-w-[44ch] text-base leading-relaxed text-muted md:text-lg">{s.intro}</p>

		<div class="mt-7 flex flex-wrap justify-center gap-3">
			{#if empty}
				<a href="/upload" class="btn">＋ Add the first memories</a>
				<a href="/tapes" class="btn-ghost">Start the tape shelf</a>
			{:else}
				<a href="/random" class="btn" data-sveltekit-preload-data="off">▶&nbsp; Play a memory</a>
				<a href="/tapes" class="btn-ghost">The tape shelf</a>
			{/if}
		</div>

		{#if dedications.length}
			<div
				class="mx-auto mt-8 grid max-w-3xl gap-6 border-t border-line pt-7 md:mt-10 md:pt-8 {dedications.length > 1
					? 'md:grid-cols-2 md:gap-10 md:text-left'
					: 'max-w-xl'}"
			>
				{#each dedications as d, i (i)}
					<div>
						<p class="eyebrow">{d.label || 'For the family'}</p>
						<blockquote class="mt-2 font-serif text-xl leading-snug italic md:text-[22px]">“{d.text}”</blockquote>
						{#if d.from}<p class="mt-2 text-sm text-muted">— {d.from}</p>{/if}
					</div>
				{/each}
			</div>
		{/if}
	</div>
</section>

<!-- Featured memory strip -->
{#if f}
	<a
		href="/m/{f.id}"
		class="group mt-6 grid items-center gap-4 rounded-xl border border-line bg-surface p-3.5 shadow-soft transition hover:border-gold/60 sm:grid-cols-[220px_1fr_auto] sm:gap-6 sm:p-4"
	>
		<div class="tile aspect-[4/3] w-full rounded-md">
			<img src="/files/{f.id}/large.webp" alt={fCaption} />
			<span class="osd top-2 left-2.5 z-[1]">{f.kind === 'video' ? 'PLAY ▶' : 'STILL'}</span>
			{#if f.kind === 'video' && f.duration}<span class="osd top-2 right-2.5 z-[1]">{formatDuration(f.duration)}</span>{/if}
		</div>
		<div class="min-w-0">
			<p class="eyebrow">A memory from the archive</p>
			<h2 class="mt-1 truncate font-serif text-2xl leading-tight group-hover:text-gold md:text-[26px]">
				{fCaption || (f.kind === 'video' ? 'A home video' : 'A photograph')}
			</h2>
			{#if summaryLine}<p class="mt-1.5 text-sm text-muted">{summaryLine}</p>{/if}
		</div>
		<span class="btn-ghost h-10! shrink-0 px-4! max-sm:w-full">Open →</span>
	</a>
{/if}

<!-- On This Day in past years: centered card, swipeable left/right when more than one -->
{#if onThisDayList.length}
	<section class="mt-10 rounded-2xl border border-line bg-surface p-5 text-center shadow-soft md:p-8">
		<p class="eyebrow">On this day</p>
		<h2 class="mt-1 text-3xl md:text-[36px]">{data.todayLabel}, in past years</h2>

		<div class="relative mx-auto mt-6 max-w-lg">
			<div
				bind:this={otdTrack}
				onscroll={onOtdScroll}
				class="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
			>
				{#each onThisDayList as item (item.key)}
					<a href={item.href} class="group block w-full shrink-0 snap-center px-0.5">
						<div class="tile aspect-[4/3] rounded-lg {item.scene ? 'scanlines' : ''}">
							<img src={item.src} alt={item.title} loading="lazy" />
							{#if item.badge}<span class="osd top-2.5 left-3 z-[1]">{item.badge}</span>{/if}
						</div>
						<p class="mt-3 font-serif text-2xl leading-tight italic group-hover:text-gold">{item.title}</p>
						{#if item.meta}<p class="mt-1 text-sm text-muted">{item.meta}</p>{/if}
					</a>
				{/each}
			</div>

			{#if onThisDayList.length > 1}
				<div class="mt-5 flex items-center justify-center gap-3">
					<button
						type="button"
						onclick={() => goOtd(otdIndex - 1)}
						class="btn-ghost h-10! w-10! px-0!"
						aria-label="Previous memory"
					>←</button>
					<div class="flex items-center gap-1.5">
						{#each onThisDayList as item, i (item.key)}
							<button
								type="button"
								onclick={() => goOtd(i)}
								aria-label="Memory {i + 1}"
								class="h-2 rounded-full transition-all {i === otdIndex ? 'w-5 bg-accent' : 'w-2 bg-line hover:bg-muted'}"
							></button>
						{/each}
					</div>
					<button
						type="button"
						onclick={() => goOtd(otdIndex + 1)}
						class="btn-ghost h-10! w-10! px-0!"
						aria-label="Next memory"
					>→</button>
				</div>
				<p class="mono mt-2 text-[11px]! text-muted">Swipe to see all {onThisDayList.length}</p>
			{/if}
		</div>

		<div class="mt-5 flex justify-center">
			<Slideshow title="On {data.todayLabel}" items={data.onThisDay.items} scenes={data.onThisDay.scenes} />
		</div>
	</section>
{/if}

<!-- Visual Chapter Grid -->
{#if decadeChapters.length || data.tapes.length || shownOccasions.length}
	<section class="mt-12 md:mt-16">
		<div class="mb-5 flex flex-wrap items-end justify-between gap-4">
			<div>
				<p class="eyebrow mb-1">Open a chapter</p>
				<h2 class="text-3xl md:text-[38px]">Browse the archive</h2>
			</div>
			{#if summaryLine}<span class="mono text-muted">{summaryLine}</span>{/if}
		</div>

		<div class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5">
			{#each decadeChapters as c (c.decade)}
				<a
					href={c.href}
					class="group flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-soft transition hover:-translate-y-0.5 hover:border-gold/60"
				>
					<div class="tile aspect-[4/3] rounded-none! {c.cover?.scene ? 'scanlines' : ''}">
						{#if c.cover}
							<img src={c.cover.src} alt="" loading="lazy" />
						{/if}
					</div>
					<div class="p-3.5 md:p-4">
						<h3 class="font-serif text-xl leading-tight group-hover:text-gold md:text-2xl">The {c.decade}s</h3>
						<p class="mt-1 text-xs text-muted md:text-sm">
							{count(c.totalItems, 'memory', 'memories')}
							{#if c.totalScenes}<span class="text-pine"> · {count(c.totalScenes, 'scene')}</span>{/if}
						</p>
					</div>
				</a>
			{/each}

			{#if data.occasions.christmas}
				{@const xmas = data.occasions.christmas}
				<a
					href="/occasion/christmas"
					class="group flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-soft transition hover:-translate-y-0.5 hover:border-gold/60"
				>
					<div class="tile aspect-[4/3] rounded-none!">
						{#if xmas.cover}<img src="/files/{xmas.cover}/thumb.webp" alt="" loading="lazy" />{/if}
					</div>
					<div class="p-3.5 md:p-4">
						<h3 class="font-serif text-xl leading-tight group-hover:text-gold md:text-2xl">Christmases</h3>
						<p class="mt-1 text-xs text-muted md:text-sm">
							{dots(count(data.christmases, 'year'), count(xmas.count, 'memory', 'memories'))}
						</p>
					</div>
				</a>
			{/if}

			{#if data.tapes.length}
				<a
					href="/tapes"
					class="group flex flex-col justify-between overflow-hidden rounded-xl border border-line bg-surface p-3.5 shadow-soft transition hover:-translate-y-0.5 hover:border-gold/60 md:p-4"
				>
					<div class="mx-auto w-full max-w-[190px] py-2 transition duration-500 group-hover:-rotate-1">
						<Cassette tape={data.tapes[0]} subtitle={data.tapes[0].first_year ? String(data.tapes[0].first_year) : ''} />
					</div>
					<div class="mt-2">
						<h3 class="font-serif text-xl leading-tight group-hover:text-gold md:text-2xl">The Tape Shelf</h3>
						<p class="mt-1 text-xs text-muted md:text-sm">{data.digitized} of {count(data.tapes.length, 'tape')} digitized</p>
					</div>
				</a>
			{/if}

			<a
				href="/favourites"
				class="group flex flex-col justify-between rounded-xl border border-line bg-surface p-4 shadow-soft transition hover:-translate-y-0.5 hover:border-gold/60 md:p-5"
			>
				<span class="font-serif text-3xl text-accent" aria-hidden="true">♥</span>
				<div class="mt-6">
					<h3 class="font-serif text-xl leading-tight group-hover:text-gold md:text-2xl">Favourites</h3>
					<p class="mt-1 text-xs text-muted md:text-sm">The family’s most-loved photos &amp; scenes</p>
				</div>
			</a>
		</div>
	</section>
{/if}

<!-- Jump straight to any year (+ Mystery box) -->
{#if data.years.length || data.undated}
	<section class="mt-12 border-t border-line pt-8 md:mt-14">
		<p class="eyebrow">Or jump to a year</p>
		<div class="mt-4 flex flex-wrap gap-2">
			{#each data.years as y (y.year)}
				<a
					href="/year/{y.year}"
					class="inline-flex items-baseline gap-2 rounded-full border border-line bg-surface px-4 py-2 transition hover:border-ink"
				>
					<span class="font-serif text-lg leading-none">{y.year}</span>
					<span class="font-mono text-xs text-muted">{y.count + y.scenes}</span>
				</a>
			{/each}
			{#if data.undated}
				<a
					href="/undated"
					class="inline-flex items-baseline gap-2 rounded-full border border-dashed border-gold/70 bg-surface px-4 py-2 transition hover:border-ink"
				>
					<span class="font-serif text-lg leading-none italic">Mystery box</span>
					<span class="font-mono text-xs text-gold">{data.undated} undated</span>
				</a>
			{/if}
		</div>
	</section>
{/if}

<!-- Tapes shelf preview -->
{#if data.tapes.length}
	<div id="tapes" class="mt-16 mb-6 flex flex-wrap items-end justify-between gap-4 border-t border-line pt-10 md:mt-20">
		<div>
			<p class="eyebrow mb-1">Home movies</p>
			<h2 class="text-3xl md:text-[38px]">The tape shelf</h2>
		</div>
		<a href="/tapes" class="text-sm text-muted hover:text-ink">See all {count(data.tapes.length, 'tape')} →</a>
	</div>
	<div class="grid grid-cols-2 gap-x-5 gap-y-8 md:grid-cols-4 md:gap-6">
		{#each data.tapes.slice(0, 4) as tape (tape.id)}
			<a href="/tapes/{tape.id}" class="group block">
				<div class="transition duration-500 group-hover:-translate-y-1 group-hover:-rotate-1">
					<Cassette {tape} subtitle={tape.first_year ? String(tape.first_year) : ''} />
				</div>
				<p class="mt-4 font-serif text-[20px] leading-tight md:text-[22px]">{tape.name}</p>
				{#if tapeSpan(tape)}<p class="mt-1 font-serif text-base text-ink/80 italic md:text-lg">{tapeSpan(tape)}</p>{/if}
				<p class="mono mt-0.5 text-[11px]! text-muted">
					{dots(
						tape.status === 'ready' ? formatDuration(tape.duration) : tape.media_id ? 'getting ready' : 'not digitized yet'
					)}
				</p>
			</a>
		{/each}
	</div>
{/if}

<!-- Occasions -->
{#if shownOccasions.length}
	<div id="occasions" class="mt-16 mb-6 scroll-mt-32 border-t border-line pt-10 md:mt-20 md:scroll-mt-24">
		<p class="eyebrow mb-1">Occasions</p>
		<h2 class="text-3xl md:text-[38px]">The days we celebrated</h2>
	</div>
	<div class="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-4">
		{#each shownOccasions as o (o.slug)}
			{@const info = data.occasions[o.slug]}
			<a href="/occasion/{o.slug}" class="group relative flex h-32 flex-col justify-end overflow-hidden rounded-lg px-4 py-4 text-white md:h-40 md:px-5">
				{#if info.cover}
					<img src="/files/{info.cover}/thumb.webp" alt="" loading="lazy" class="absolute inset-0 h-full w-full object-cover saturate-[0.8] sepia-[0.2] transition duration-700 group-hover:scale-105" />
				{/if}
				<div class="absolute inset-0" style:background="linear-gradient(transparent 20%, color-mix(in srgb, {o.color} 85%, black))"></div>
				<p class="relative font-serif text-2xl leading-none md:text-[26px]">{o.name}</p>
				<p class="mono relative mt-1 text-[11px]! opacity-85">{count(info.count, 'memory', 'memories')}</p>
			</a>
		{/each}
	</div>
{/if}
