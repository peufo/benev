<script lang="ts">
	import type { Period, Tag, Team } from '@prisma/client'
	import { eventPath } from '#lib/eventPath.js'
	import { formatRange } from '#lib/formatRange.js'
	import { TagsList } from '#lib/tag/index.js'

	interface Props {
		period: Period & { team: Team; tags: Tag[] }
	}

	let { period }: Props = $props()
</script>

<div class="flex flex-col gap-2">
	<a
		href={eventPath('/admin/teams/[teamId]', { teamId: period.teamId })}
		class="link link-hover font-medium w-fit"
	>
		{period.team.name}
	</a>
	<span class="text-sm">{formatRange(period)}</span>
	{#if period.tags.length}
		<div class="flex flex-wrap gap-1">
			<TagsList tags={period.tags} />
		</div>
	{/if}
	<p class="text-sm opacity-70">
		Tu n'es pas responsable de ce secteur : ce créneau est en lecture seule.
	</p>
</div>
