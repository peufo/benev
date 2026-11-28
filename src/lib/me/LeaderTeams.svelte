<script lang="ts">
	import type { TeamWithComputedValues } from '#lib/server/index.js'
	import { eventPath } from '#lib/eventPath.js'
	import Progress from '#lib/Progress.svelte'
	import TeamStateIcon from '#lib/team/TeamStateIcon.svelte'

	interface Props {
		teams: TeamWithComputedValues[]
	}

	let { teams }: Props = $props()

	// La relation n'est pas triée au chargement: l'ordre est celui que l'organisation a donné.
	const sorted = $derived(teams.toSorted((a, b) => a.position - b.position))
</script>

<div class="flex flex-col">
	{#each sorted as team (team.id)}
		<a href={eventPath('/admin/teams/[teamId]', { teamId: team.id })} class="menu-item gap-2">
			<TeamStateIcon {team} />
			<span class="min-w-0 truncate">{team.name}</span>
			<Progress
				period={{
					maxSubscribe: team.maxSubscribes,
					subscribes: team.periods.flatMap(({ subscribes }) => subscribes),
				}}
				class="ml-auto min-w-0 w-16 shrink-0"
				badgeClass="ml-auto"
			/>
		</a>
	{/each}
</div>
