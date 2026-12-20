<script lang="ts">
	import { tick } from 'svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let copiedCode = $state('');
	let printCode = $state<string | null>(null);
	let qrs = $state<Record<string, string>>({});

	$effect(() => {
		const list = data.invites.map((i) => ({ code: i.code, link: i.link }));
		if (form?.code && form?.link && !list.some((i) => i.code === form.code)) {
			list.push({ code: form.code, link: form.link });
		}
		if (!list.length) return;
		let cancelled = false;
		import('qrcode').then(async ({ default: QRCode }) => {
			const entries = await Promise.all(
				list.map(async (inv) => [
					inv.code,
					await QRCode.toString(inv.link, { type: 'svg', margin: 1, color: { dark: '#1f1b17', light: '#ffffff' } })
				] as const)
			);
			if (!cancelled) qrs = Object.fromEntries(entries);
		});
		return () => {
			cancelled = true;
		};
	});

	function copy(code: string, link: string) {
		navigator.clipboard.writeText(link).then(() => {
			copiedCode = code;
			setTimeout(() => {
				if (copiedCode === code) copiedCode = '';
			}, 2500);
		});
	}

	async function printCards(code: string | null) {
		printCode = code;
		await tick();
		window.print();
	}

	const cardsToPrint = $derived(
		printCode ? data.invites.filter((i) => i.code === printCode) : data.invites
	);
</script>

<svelte:head><title>The family</title></svelte:head>

<div class="no-print">
<section class="pt-12 pb-10 md:pt-16">
	<p class="eyebrow">Members & settings</p>
	<h1 class="mt-3 text-5xl leading-[1.05] md:text-6xl">The family</h1>
	<p class="mt-4 text-muted">Everyone who can see and add memories. <a href="/family/storage" class="link">See what's taking up space</a></p>
</section>

<section class="grid gap-6 md:grid-cols-2">
	<div class="card">
		<h2 class="text-3xl">Invite someone</h2>
		<p class="mt-1 text-sm text-muted">Makes a one-time link &amp; printable QR gift card (valid 30 days). They scan it or tap the link to pick their own password.</p>
		<form method="POST" action="?/invite" class="mt-5 flex gap-2">
			<input class="field" name="note" placeholder="Who is it for? e.g. Mom & Dad" />
			<button class="btn shrink-0">Create link</button>
		</form>

		{#if form?.link && form?.code}
			<div class="mt-5 rounded-xl border border-line bg-surface-2 p-4">
				<div class="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
					<div class="h-32 w-32 shrink-0 overflow-hidden rounded-lg border border-line bg-white p-2 shadow-xs [&>svg]:h-full [&>svg]:w-full">
						<!-- eslint-disable-next-line svelte/no-at-html-tags -->
						{@html qrs[form.code] ?? ''}
					</div>
					<div class="min-w-0 flex-1 text-center sm:text-left">
						<p class="eyebrow">Ready to gift</p>
						<p class="mt-1 font-serif text-xl">{form.note ? `For ${form.note}` : 'Personal invite'}</p>
						<p class="mt-1 font-mono text-xs break-all text-muted">{form.link}</p>
						<div class="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
							<button type="button" class="btn h-9! px-4! text-xs!" onclick={() => printCards(form.code!)}>⎙ Print gift card</button>
							<button type="button" class="btn-ghost h-9! px-4! text-xs!" onclick={() => copy(form.code!, form.link!)}>
								{copiedCode === form.code ? 'Copied!' : 'Copy link'}
							</button>
						</div>
					</div>
				</div>
			</div>
		{/if}
	</div>

	<div class="card">
		<h2 class="text-3xl">Members</h2>
		<ul class="mt-3 divide-y divide-line">
			{#each data.members as m (m.email)}
				<li class="flex items-center justify-between gap-4 py-3">
					<div class="min-w-0">
						<p class="font-medium">{m.name} {#if m.is_admin}<span class="mono text-[10px]! text-gold">· owner</span>{/if}</p>
						<p class="truncate text-sm text-muted">{m.email}</p>
					</div>
					<span class="shrink-0 font-mono text-xs text-muted">{m.uploads} uploads</span>
				</li>
			{/each}
		</ul>
	</div>
</section>

{#if data.invites.length}
	<section class="card mt-6">
		<div class="flex flex-wrap items-end justify-between gap-4">
			<div>
				<h2 class="text-3xl">Pending invite cards</h2>
				<p class="mt-1 text-sm text-muted">Each QR code works once. Print one card or print the whole sheet to tuck into Christmas cards.</p>
			</div>
			{#if data.invites.length > 1}
				<button type="button" class="btn h-10! px-4!" onclick={() => printCards(null)}>⎙ Print all {data.invites.length} cards</button>
			{/if}
		</div>
		<ul class="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each data.invites as inv (inv.code)}
				<li class="flex flex-col justify-between rounded-xl border border-line bg-bg p-4">
					<div class="flex items-center gap-3.5">
						<div class="h-20 w-20 shrink-0 overflow-hidden rounded-md border border-line bg-white p-1.5 [&>svg]:h-full [&>svg]:w-full">
							<!-- eslint-disable-next-line svelte/no-at-html-tags -->
							{@html qrs[inv.code] ?? ''}
						</div>
						<div class="min-w-0 flex-1">
							<p class="truncate font-serif text-xl leading-tight">{inv.note ? `For ${inv.note}` : 'Open invite'}</p>
							<p class="mt-1 truncate font-mono text-[11px] text-muted">{inv.link.replace(/^https?:\/\//, '')}</p>
						</div>
					</div>
					<div class="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
						<button type="button" class="btn-ghost h-8! px-3! text-xs!" onclick={() => printCards(inv.code)}>⎙ Print</button>
						<button type="button" class="btn-ghost h-8! px-3! text-xs!" onclick={() => copy(inv.code, inv.link)}>
							{copiedCode === inv.code ? 'Copied!' : 'Copy'}
						</button>
						<form method="POST" action="?/revokeInvite" class="ml-auto">
							<input type="hidden" name="code" value={inv.code} />
							<button class="text-xs text-muted hover:text-red-700">Remove</button>
						</form>
					</div>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<!-- The words on the front page -->
<section id="front-page" class="card mt-6 scroll-mt-24">
	<h2 class="text-3xl">The front page</h2>
	<p class="mt-1 text-sm text-muted">Make it yours. Leave a box empty to go back to the standard text.</p>
	<form method="POST" action="?/frontPage" class="mt-6 grid gap-5 md:grid-cols-2">
		<label class="block">
			<span class="label">Family name</span>
			<input class="field" name="family_name" value={data.settings.family_name} placeholder="e.g. Smith → “The Smith Family”" />
		</label>
		<div class="hidden md:block"></div>
		<label class="block">
			<span class="label">Headline</span>
			<input class="field" name="headline" value={data.settings.headline} placeholder={data.defaults.headline} />
		</label>
		<label class="block">
			<span class="label">…second line, in italics</span>
			<input class="field font-serif text-lg italic" name="headline_italic" value={data.settings.headline_italic} placeholder={data.defaults.headline_italic} />
		</label>
		<label class="block md:col-span-2">
			<span class="label">A few words underneath</span>
			<textarea class="field" name="intro" rows="2" placeholder={data.defaults.intro}>{data.settings.intro}</textarea>
		</label>
		<div class="border-t border-line pt-5 md:col-span-2">
			<p class="eyebrow">Dedication 1 <span class="font-normal text-muted">(optional)</span></p>
			<div class="mt-4 grid gap-4 md:grid-cols-2">
				<label class="block">
					<span class="label">To</span>
					<input class="field" name="dedication_label" value={data.settings.dedication_label} placeholder="e.g. For Mom & Dad" />
				</label>
				<label class="block">
					<span class="label">From</span>
					<input class="field" name="dedication_from" value={data.settings.dedication_from} placeholder="e.g. Christmas 2026, with love" />
				</label>
				<label class="block md:col-span-2">
					<span class="label">Note</span>
					<textarea class="field font-serif text-lg italic" name="dedication" rows="2" placeholder="For Mom and Dad, who kept every tape, and labelled every one."
						>{data.settings.dedication}</textarea
					>
				</label>
			</div>
		</div>
		<div class="border-t border-line pt-5 md:col-span-2">
			<p class="eyebrow">Dedication 2 <span class="font-normal text-muted">(optional)</span></p>
			<div class="mt-4 grid gap-4 md:grid-cols-2">
				<label class="block">
					<span class="label">To</span>
					<input class="field" name="dedication_2_label" value={data.settings.dedication_2_label} placeholder="e.g. For my brothers & sisters" />
				</label>
				<label class="block">
					<span class="label">From</span>
					<input class="field" name="dedication_2_from" value={data.settings.dedication_2_from} placeholder="e.g. Love always" />
				</label>
				<label class="block md:col-span-2">
					<span class="label">Note</span>
					<textarea class="field font-serif text-lg italic" name="dedication_2" rows="2" placeholder="For all the laughs, fights, and mornings we'll never forget."
						>{data.settings.dedication_2}</textarea
					>
				</label>
			</div>
		</div>
		<div class="flex items-end gap-4 md:col-span-2">
			<button class="btn">Save</button>
			{#if form?.frontPageSaved}<p class="success">Saved — <a href="/" class="link">have a look</a>.</p>{/if}
		</div>
	</form>
</section>

<section id="samples" class="card mt-6 scroll-mt-24">
	<h2 class="text-3xl">Sample photos</h2>
	{#if data.samples}
		<p class="mt-1 text-sm text-muted">
			{data.samples} sample memories are mixed into the timeline{data.addingSamples ? ', and more are still being made' : ''}.
			Removing them only removes samples; anything your family uploaded stays.
		</p>
		<form method="POST" action="?/removeSamples" class="mt-5">
			<button class="btn">Remove all samples</button>
		</form>
	{:else}
		<p class="mt-1 max-w-2xl text-sm text-muted">
			Want to see how the site looks before adding your own? This adds about 80 made-up photos and short videos, plus three tapes on the tape shelf, across
			the 70s, 80s, 90s and 2000s. They're marked as samples, so one click removes them all again.
		</p>
		{#if form?.samplesRemoved}<p class="success mt-2">Removed {form.samplesRemoved} samples.</p>{/if}
		<form method="POST" action="?/addSamples" class="mt-5">
			<button class="btn" disabled={data.addingSamples}>{data.addingSamples ? 'Still removing the last ones…' : 'Add sample photos'}</button>
		</form>
	{/if}
	{#if form?.samplesStarted}
		<p class="mt-3 text-sm text-muted">Started! They appear on the <a href="/" class="link">timeline</a> over the next minute or two.</p>
	{/if}
</section>
</div>

<!-- Print-only keepsake gift cards (styled like a cassette label to slip into a Christmas card) -->
<section class="print-only">
	<div class="print-grid">
		{#each cardsToPrint as inv (inv.code)}
			<article class="gift-card">
				<div class="gift-card-top">
					<span class="gift-dot"></span>
					<span class="gift-site">{data.siteName}</span>
					<span class="gift-tape">PLAY ▶</span>
				</div>
				<div class="gift-card-body">
					<div class="gift-qr">
						<!-- eslint-disable-next-line svelte/no-at-html-tags -->
						{@html qrs[inv.code] ?? ''}
					</div>
					<div class="gift-text">
						<p class="gift-for">{inv.note ? `For ${inv.note}` : 'Your personal invite'}</p>
						<p class="gift-title">Our family photos &amp; home videos — all in one private place.</p>
						<p class="gift-how">Point your phone’s camera at this code to open the archive and set up your account.</p>
					</div>
				</div>
				<p class="gift-url">{inv.link}</p>
			</article>
		{/each}
	</div>
</section>

<style>
	.print-only {
		display: none;
	}
	@media print {
		.print-only {
			display: block;
		}
		.print-grid {
			display: grid;
			grid-template-columns: repeat(2, 1fr);
			gap: 16px;
		}
		.gift-card {
			break-inside: avoid;
			border: 1.5px dashed #b9ad9b;
			border-radius: 10px;
			padding: 16px;
			background: #fffdf8;
			color: #1f1b17;
		}
		.gift-card-top {
			display: flex;
			align-items: center;
			gap: 8px;
			border-bottom: 1px solid #e2dacd;
			padding-bottom: 8px;
			margin-bottom: 12px;
		}
		.gift-dot {
			width: 8px;
			height: 8px;
			border-radius: 999px;
			background: #d23a2a;
			-webkit-print-color-adjust: exact;
			print-color-adjust: exact;
		}
		.gift-site {
			font-family: Georgia, serif;
			font-size: 16px;
		}
		.gift-tape {
			margin-left: auto;
			font-family: 'Courier Prime', monospace;
			font-size: 10px;
			font-weight: 700;
			letter-spacing: 0.1em;
			color: #9a7030;
		}
		.gift-card-body {
			display: flex;
			align-items: center;
			gap: 14px;
		}
		.gift-qr {
			width: 112px;
			height: 112px;
			flex-shrink: 0;
			background: #fff;
			padding: 4px;
			border: 1px solid #e2dacd;
			border-radius: 6px;
		}
		.gift-qr :global(svg) {
			width: 100%;
			height: 100%;
			display: block;
		}
		.gift-for {
			font-family: 'Courier Prime', monospace;
			font-size: 11px;
			font-weight: 700;
			text-transform: uppercase;
			letter-spacing: 0.08em;
			color: #7a1f2b;
			margin-bottom: 4px;
		}
		.gift-title {
			font-family: Georgia, serif;
			font-size: 14px;
			line-height: 1.25;
			font-style: italic;
			margin-bottom: 6px;
		}
		.gift-how {
			font-size: 11px;
			line-height: 1.35;
			color: #5a5249;
		}
		.gift-url {
			margin-top: 10px;
			padding-top: 8px;
			border-top: 1px solid #e2dacd;
			font-family: 'Courier Prime', monospace;
			font-size: 9px;
			color: #71695f;
			word-break: break-all;
		}
	}
</style>
