<script lang="ts">
	import { Check } from '@lucide/svelte'
	import type { EventTier } from '@prisma/client'
	import type { RemoteFormField } from '$app/server'
	import { page } from '$app/state'
	import { EVENT_TIER } from '#lib/constant/index.js'
	import { tierPriceInEur, tierPriceLabel } from '#lib/tierPrice.js'

	interface Props {
		field: RemoteFormField<string>
		value?: string
		onchange?: (value: string) => void
	}

	let { field, value = $bindable('basic'), onchange }: Props = $props()

	let showEur = $derived(page.data.pricing?.currency === 'EUR')

	const plans: EventTier[] = ['basic', 'standard', 'premium']

	function select(plan: EventTier) {
		value = plan
		onchange?.(plan)
	}
</script>

<div class="grid grid-cols-1 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Choisir un plan">
	{#each plans as plan (plan)}
		{@const config = EVENT_TIER[plan]}
		{@const selected = value === plan}
		{@const priceInEur = showEur ? tierPriceInEur(plan, page.data.pricing!.eurRate) : null}
		<button
			type="button"
			role="radio"
			aria-checked={selected}
			class="card text-left border rounded-field p-4 transition-all duration-200 {selected
				? 'border-primary bg-primary/5'
				: 'border-soft bg-base-100 hover:border-primary/50 hover:bg-base-200/30'}"
			onclick={() => select(plan)}
		>
			<div class="flex items-start justify-between gap-3">
				<div>
					<h3 class="font-bold text-base-content">{config.label}</h3>
					<p class="text-xl font-extrabold text-primary tracking-tight">
						{tierPriceLabel(plan)}
					</p>
					{#if priceInEur}
						<p class="text-sm font-medium text-base-content/80">ou {priceInEur}</p>
					{:else if showEur}
						<!-- Côte à côte, le plan gratuit garde son quota aligné sur ses voisins. -->
						<p class="hidden text-sm sm:block" aria-hidden="true">&nbsp;</p>
					{/if}
				</div>
				<div
					class="w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5"
					class:border-primary={selected}
					class:bg-primary={selected}
					class:border-base-300={!selected}
				>
					{#if selected}
						<Check class="w-3 h-3 text-primary-content" strokeWidth={3} />
					{/if}
				</div>
			</div>
			<p class="mt-2 text-sm text-base-content/80">
				{#if config.max === null}
					Bénévoles illimités
				{:else}
					Jusqu'à {config.max} bénévoles
				{/if}
			</p>
		</button>
	{/each}
</div>

<input {...field.as('hidden', value)} />
