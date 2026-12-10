<script lang="ts">
	import { Drawer } from 'fuma'
	import PeriodForm from './PeriodForm.svelte'
	import type { Member } from '@prisma/client'
	import { SubscribeInviteForm } from '#lib/subscribe/index.js'
	import PeriodSubscribes from './PeriodSubscribes.svelte'
	import PeriodSummary from './PeriodSummary.svelte'
	import { canManageTeam } from '#lib/pageAccess.js'
	import Progress from '#lib/Progress.svelte'
	import type { FormDataPeriod } from '#lib/server/index.js'

	interface Props {
		period?: Partial<FormDataPeriod>
	}

	let { period = {} }: Props = $props()

	const isExisting = (p: Partial<FormDataPeriod>): p is FormDataPeriod => !!p.id

	let member: Member | undefined = $state(undefined)

	// Le planning et les inscriptions montrent tout l'évènement: un·e responsable y ouvre aussi les
	// créneaux des autres secteurs.
	const canManage = $derived(!period.team || canManageTeam(period.team.id))
	const title = $derived.by(() => {
		if (!period.id) return "Création d'un créneau"
		return canManage ? "Édition d'un créneau" : 'Créneau'
	})
</script>

<Drawer key="form_period" maxWidth="400px" {title} class="surface-drawer">
	{#snippet children({ close })}
		{#if isExisting(period) && !canManage}
			<PeriodSummary {period} />
		{:else}
			<PeriodForm {period} onsuccess={() => close()} ondelete={() => close()} />
		{/if}

		{#if period?.id}
			<div class="divider"></div>

			<div class="flex flex-col gap-2 mb-4">
				{#if period.subscribes && period.maxSubscribe}
					<Progress
						period={{ maxSubscribe: period.maxSubscribe, subscribes: period.subscribes }}
						withLabel
					/>
					<PeriodSubscribes subscribes={period.subscribes} {canManage} />
				{/if}

				{#if canManage && period.id && !period.isComplet}
					<SubscribeInviteForm bind:member periodId={period.id} />
				{/if}
			</div>
		{/if}
	{/snippet}
</Drawer>
