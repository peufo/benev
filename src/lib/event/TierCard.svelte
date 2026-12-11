<script lang="ts">
	import type { ResolvedPathname } from '$app/types'
	import type { EventTier } from '@prisma/client'
	import { CheckIcon, InfinityIcon } from '@lucide/svelte'
	import { page } from '$app/state'
	import { EVENT_TIER } from '#lib/constant/index.js'
	import { tierPrice, tierPriceInEur } from '#lib/tierPrice.js'

	interface Props {
		tier: EventTier
		/** Le plan déjà payé: la carte annonce alors ce qu'il reste à payer. */
		from?: EventTier
		action?: { label: string; href: ResolvedPathname } | 'current' | undefined
		features?: string[]
	}

	let { tier, from = 'basic', action = undefined, features = [] }: Props = $props()

	let config = $derived(EVENT_TIER[tier])
	let isCurrent = $derived(action === 'current')
	let actionConfig = $derived(action && action !== 'current' ? action : null)
	let price = $derived(tierPrice(tier, from))
	let showEur = $derived(page.data.pricing?.currency === 'EUR')
	let priceInEur = $derived(showEur ? tierPriceInEur(tier, page.data.pricing!.eurRate, from) : null)
</script>

<div class="card bg-base-100 border border-soft shadow-sm flex flex-col">
	<div class="card-body flex flex-col flex-1">
		<div class="flex-1">
			<div class="flex items-start justify-between gap-3">
				<h3 class="text-xl font-bold text-base-content">{config.label}</h3>
				{#if isCurrent}
					<span class="badge badge-primary">Plan actif</span>
				{/if}
			</div>

			<div class="mt-2 flex items-baseline gap-1">
				<span class="text-4xl font-extrabold text-primary tracking-tight">
					{price.value}
				</span>
				{#if price.unit}
					<span class="text-lg text-base-content/70">{price.unit}</span>
				{/if}
			</div>
			{#if priceInEur}
				<p class="text-base font-medium text-base-content/80">ou {priceInEur}</p>
			{:else if showEur}
				<!-- Côte à côte, la carte du plan gratuit garde sa liste alignée sur ses voisines. -->
				<p class="hidden text-base md:block" aria-hidden="true">&nbsp;</p>
			{/if}
			{#if from !== 'basic'}
				<p class="mt-1 text-sm text-base-content/70">
					La différence avec ton plan {EVENT_TIER[from].label}
				</p>
			{/if}

			<ul class="mt-4 space-y-2 text-base-content/80">
				<li class="flex items-start gap-2">
					{#if config.max === null}
						<InfinityIcon class="w-5 h-5 text-primary shrink-0 mt-0.5" strokeWidth={2.5} />
						<span>
							Bénévoles <span class="font-bold text-primary">illimités</span>
						</span>
					{:else}
						<CheckIcon class="w-5 h-5 text-primary shrink-0 mt-0.5" strokeWidth={2.5} />
						<span>Jusqu'à {config.max} bénévoles</span>
					{/if}
				</li>
				{#each features as feature (feature)}
					<li class="flex items-start gap-2">
						<CheckIcon class="w-5 h-5 text-primary shrink-0 mt-0.5" strokeWidth={2.5} />
						<span>{feature}</span>
					</li>
				{/each}
			</ul>
		</div>

		{#if actionConfig}
			<a href={actionConfig.href} class="btn btn-outline btn-primary mt-6 w-full">
				{actionConfig.label}
			</a>
		{:else if isCurrent}
			<button class="btn btn-outline btn-primary mt-6 w-full" disabled>Plan actif</button>
		{/if}
	</div>
</div>
