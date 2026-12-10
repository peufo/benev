<script lang="ts">
	import { tip } from 'fuma'
	import { urlParam } from 'fuma'
	import { PinIcon, PlusIcon } from '@lucide/svelte'
	import type { Milestone, Team } from '@prisma/client'
	import { afterNavigate, goto } from '$app/navigation'
	import TeamRow from '#lib/plan/TeamRow.svelte'
	import TeamStateIcon from '#lib/team/TeamStateIcon.svelte'
	import { daytz, type Dayjs } from '#lib/dayjs.js'
	import { eventPath } from '#lib/eventPath.js'
	import { isEventAdmin } from '#lib/pageAccess.js'
	import type { PeriodWithMembers, Plan } from './types'
	import { persistHourSize, withHourSize } from './zoom'
	import { scrollOnZoom } from './scrollOnZoom'
	import { scrollOnNavigate } from './scrollOnNavigate'
	import { navigateOnScroll } from './navigateOnScroll'
	import { usePositionIndicator } from './positionIndicator'
	import { useGrabScale } from './grabScale'
	import { planTime, time } from './utils'
	import { getHourTicks } from './getDays'
	import { trackView, type View } from './trackView'
	import MilestonesLink from './MilestonesLink.svelte'

	interface Props {
		teams: (Team & { periods: PeriodWithMembers[] })[]
		plan: Plan
	}

	let { teams = $bindable(), plan = $bindable() }: Props = $props()

	let container: HTMLElement = $state()!

	function createMilestoneAt(event: MouseEvent) {
		const element = event.currentTarget as HTMLElement
		const offsetX = parseInt(element.style.translate) - TEAM_HEADER_WIDTH + element.offsetWidth / 2
		const timestamp = planTime(plan, offsetX / plan.hourSize).startOf('hour')
		goto(urlParam.with({ form_milestone: JSON.stringify({ timestamp: timestamp.toJSON() }) }), {
			replace: true,
			reset: false,
		})
	}

	const TEAM_HEADER_WIDTH = 100
	const MIN_HOUR_WIDTH = 40

	const indicator = usePositionIndicator('x')
	const grabScale = useGrabScale('x')

	let hourSpan = $derived(Math.ceil(MIN_HOUR_WIDTH / plan.hourSize))
	let totalWidth = $derived(TEAM_HEADER_WIDTH + plan.length)

	let milestonesBefore: (Milestone & { time: Dayjs })[] = $state([])
	let milestonesAfter: (Milestone & { time: Dayjs })[] = $state([])

	function onViewChange({ start, end }: View) {
		milestonesBefore = plan.milestones.filter(({ time }) => time.isBefore(start)).toReversed()
		milestonesAfter = plan.milestones.filter(({ time }) => time.isAfter(end))
	}

	afterNavigate(async (navigation) => {
		scrollOnNavigate(navigation, {
			node: container,
			plan,
			onScroll: grabScale.setScrollOrigin,
		})
	})
</script>

<div
	class="overflow-scroll bg-base-100 grow relative"
	bind:this={container}
	use:scrollOnZoom={{
		scaleX: plan.hourSize,
		marginX: TEAM_HEADER_WIDTH,
		onZoom({ scaleX }) {
			plan = withHourSize(plan, scaleX)
			persistHourSize(scaleX)
		},
	}}
	use:navigateOnScroll={plan}
	use:indicator.container
	use:grabScale.container
	use:trackView={{ plan, padding: TEAM_HEADER_WIDTH, onChange: onViewChange }}
	style="
		scroll-padding-left: {TEAM_HEADER_WIDTH + 20}px;
		scroll-padding-top: 100px;
	"
>
	<!-- SCALE -->
	<div
		class="sticky top-0 z-30 border-b border-hard bg-base-100 flex cursor-grab"
		style:width="{totalWidth}px"
		use:grabScale.scale
	>
		<div class="bg-accent rounded w-0.75 h-8 bottom-0" use:indicator.element></div>

		<div
			class="sticky bg-base-100 left-0 border-r border-hard shrink-0 z-10"
			style:width="{TEAM_HEADER_WIDTH}px"
		></div>

		{#each plan.days as { date, hours } (date.valueOf())}
			<div class="-translate-x-px">
				<!-- DAY -->
				<div
					style:left="{TEAM_HEADER_WIDTH}px"
					class="
						font-medium sticky
						border-l border-hard
						left-0 p-1 w-min whitespace-nowrap text-sm
					"
				>
					{date.format('dddd DD.MM')}
				</div>
				<!-- HOURS -->
				<div class="flex text-sm">
					<!-- Clé par index: au passage à l'heure d'hiver, le même libellé revient deux fois. -->
					{#each getHourTicks(hours, hourSpan) as { span, label }, i (i)}
						<div style:width="{plan.hourSize * span}px" class="border-l border-hard px-1">
							{label}
						</div>
					{/each}
				</div>
			</div>
		{/each}
	</div>

	{#each teams as team, teamIndex (team.id)}
		<div
			class="flex items-stretch border-b border-hard hover:bg-accent-softer group/team"
			style:width="{totalWidth}px"
		>
			<a
				href={eventPath('/admin/teams/[teamId]', { teamId: team.id })}
				data-sveltekit-replacestate
				data-sveltekit-reset="false"
				style:width="{TEAM_HEADER_WIDTH}px"
				class="
					p-1 sticky shrink-0 left-0 z-20 font-medium text-sm flex items-center gap-1
					border-r border-hard
					cursor-pointer
					not-group-hover/team:bg-base-100
					group-hover/team:bg-accent-soft
					hover:underline
				"
			>
				<TeamStateIcon {team} />
				{team.name}
			</a>
			<TeamRow {team} {plan} onupdate={(newTeam) => (teams = teams.with(teamIndex, newTeam))} />
		</div>
	{/each}

	<!-- CREATE TEAM + MILESTONES -->
	<div
		class="flex items-stretch border-b border-hard bg-base-200/40 group relative"
		style:width="{totalWidth}px"
	>
		<div
			style:width="{TEAM_HEADER_WIDTH}px"
			class="p-1 sticky shrink-0 left-0 z-10 font-medium text-sm border-r border-hard bg-base-100 flex items-center justify-around"
		>
			{#if isEventAdmin()}
				<a
					class="btn btn-sm btn-square btn-secondary"
					href={urlParam.with({ form_team: '{}' })}
					data-sveltekit-replacestate
					data-sveltekit-reset="false"
					use:tip={{ content: 'Ajouter un secteur' }}
				>
					<PlusIcon />
				</a>
			{/if}
		</div>

		<div class="w-full h-14 relative">
			{#each plan.milestonesInRange as milestone (milestone.id)}
				{@const leftPx =
					time(plan.hourSize).to('hour') * daytz(milestone.timestamp).diff(plan.start)}
				<span
					class="absolute w-px -left-px bg-accent/40 h-[9999px] bottom-0"
					style:translate="{leftPx}px"
				></span>
				<span
					class="absolute bottom-0 left-[-4.5px] w-2 h-2 rounded-full bg-accent"
					style:translate="{leftPx}px"
				></span>
				<div class="absolute top-1" style:translate="{leftPx}px">
					<a
						href={urlParam.with({ form_milestone: milestone.id })}
						data-sveltekit-replacestate
						data-sveltekit-reset="false"
						class="z-10 badge badge-accent badge-outline bg-base-100 hover:ring-1 ring-accent -translate-x-1/2"
					>
						{milestone.name}
					</a>
				</div>
			{/each}
		</div>
		<button
			class="btn btn-ghost btn-circle btn-xs opacity-0 group-hover:opacity-100 transition-opacity bottom-0"
			onclick={createMilestoneAt}
			use:indicator.element
			title="Ajouter un jalon"
		>
			<PinIcon size={16} class="translate-x-0.75 opacity-70" />
		</button>
	</div>

	<MilestonesLink {milestonesBefore} {milestonesAfter} />

	<div class="h-48"></div>
</div>
