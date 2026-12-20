<script lang="ts">
	import type { Comment } from '#lib/server/social.ts';

	let {
		initial,
		media,
		chapter,
		currentUserId,
		isAdmin = false
	}: {
		initial: Comment[];
		media?: number;
		chapter?: number;
		currentUserId: number;
		isAdmin?: boolean;
	} = $props();

	let list = $state<Comment[] | null>(null);
	const comments = $derived(list ?? initial);
	let body = $state('');
	let posting = $state(false);
	let problem = $state('');

	function formatDate(iso: string) {
		const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z');
		if (Number.isNaN(d.getTime())) return '';
		return d.toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' });
	}

	async function post(e: SubmitEvent) {
		e.preventDefault();
		if (!body.trim() || posting) return;
		posting = true;
		problem = '';
		try {
			const r = await fetch('/api/comments', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ ...(media != null ? { media } : { chapter }), body })
			});
			if (!r.ok) throw new Error();
			const added: Comment = await r.json();
			list = [...comments, added];
			body = '';
		} catch {
			problem = 'That didn’t save. Try again?';
		} finally {
			posting = false;
		}
	}

	async function remove(id: number) {
		problem = '';
		try {
			const r = await fetch('/api/comments', {
				method: 'DELETE',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ id })
			});
			if (!r.ok) throw new Error();
			list = comments.filter((c) => c.id !== id);
		} catch {
			problem = 'Could not remove that note.';
		}
	}
</script>

<section class="mt-12 border-t border-line pt-8">
	<p class="eyebrow">Family stories</p>
	<h2 class="mt-1 text-3xl">What do you remember?</h2>

	{#if comments.length}
		<ul class="mt-5 space-y-4">
			{#each comments as c (c.id)}
				<li class="rounded-xl border border-line bg-surface p-4">
					<div class="flex items-baseline justify-between gap-3">
						<p class="font-medium">{c.author}</p>
						<div class="flex items-center gap-3">
							<span class="font-mono text-xs text-muted">{formatDate(c.created_at)}</span>
							{#if isAdmin || c.user_id === currentUserId}
								<button
									type="button"
									onclick={() => remove(c.id)}
									class="text-xs text-muted hover:text-red-700"
									aria-label="Remove note"
								>Remove</button>
							{/if}
						</div>
					</div>
					<p class="mt-2 whitespace-pre-wrap text-ink/90">{c.body}</p>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="mt-3 text-sm text-muted">No stories here yet — add what you remember about this moment.</p>
	{/if}

	<form onsubmit={post} class="mt-5 space-y-3">
		<textarea
			class="field min-h-24"
			bind:value={body}
			maxlength="2000"
			placeholder="Write a story or note about this memory…"
			disabled={posting}
		></textarea>
		{#if problem}<p class="text-sm text-red-700 dark:text-red-400">{problem}</p>{/if}
		<button class="btn" disabled={posting || !body.trim()}>{posting ? 'Posting…' : 'Add story'}</button>
	</form>
</section>
