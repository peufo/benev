<script lang="ts">
	import { onMount } from 'svelte'
	import { loadStripe } from '@stripe/stripe-js'
	import { urlParam } from 'fuma'
	import { STRIPE_KEY } from '$app/env/public'
	import { formatPrice } from '#lib/currency.js'
	import { Card } from '#lib/ui/index.js'

	let { data } = $props()

	let checkoutElement: HTMLDivElement = $state()!
	let destroy: () => void = () => {}
	let isLoading = $state(true)

	async function initCheckout() {
		try {
			const stripe = await loadStripe(STRIPE_KEY)
			if (!stripe) throw 'stripe is not defined'
			const checkout = await stripe.initEmbeddedCheckout({ clientSecret: data.clientSecret })
			isLoading = false
			checkout.mount(checkoutElement)
			destroy = () => checkout.destroy()
		} catch (error) {
			console.error(error)
		}
	}

	onMount(() => {
		initCheckout()
		return destroy
	})
</script>

<Card class="max-w-265 mx-auto">
	{#if data.alternative}
		{@const { currency, amount } = data.alternative}
		<!-- La page se recharge: Stripe n'admet qu'une session embarquée à la fois. -->
		<a
			href={urlParam.with({ currency })}
			data-sveltekit-reload
			class="link self-center p-2 text-sm text-base-content/80 hover:text-base-content"
		>
			Payer plutôt en {currency === 'CHF' ? 'francs' : 'euros'} : {formatPrice(amount, currency)}
		</a>
	{/if}
	{#if isLoading}
		<div class="h-150 grid place-content-center">
			<span class="loading loading-ring loading-lg"></span>
		</div>
	{/if}
	<div bind:this={checkoutElement}></div>
</Card>
