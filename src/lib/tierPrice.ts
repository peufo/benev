import type { EventTier } from '@prisma/client'
import { EVENT_TIER } from '#lib/constant/index.js'
import { convertFromChf, formatPrice, type Pricing } from '#lib/currency.js'

const CHF: Pricing = { currency: 'CHF', eurRate: 1 }

/**
 * Ce que coûte un plan depuis `from`, `null` s'il est sur mesure. Un passage d'un plan à l'autre
 * vaut la différence des deux montants déjà arrondis: convertie à part, elle pourrait s'écarter
 * d'un euro de ce que les tarifs affichent.
 */
function tierAmount(tier: EventTier, pricing: Pricing, from: EventTier = 'basic'): number | null {
	const { price } = EVENT_TIER[tier]
	if (price === null) return null
	return convertFromChf(price, pricing) - convertFromChf(EVENT_TIER[from].price ?? 0, pricing)
}

/** `unit` est absent pour un plan sans montant chiffré. */
export function tierPrice(tier: EventTier, from?: EventTier): { value: string; unit?: string } {
	const amount = tierAmount(tier, CHF, from)
	return amount === null ? { value: 'Sur mesure' } : { value: String(amount), unit: 'CHF' }
}

export function tierPriceLabel(tier: EventTier): string {
	const amount = tierAmount(tier, CHF)
	return amount === null ? 'Sur mesure' : formatPrice(amount, 'CHF')
}

/** Ce que le plan coûte en euros, `null` quand il n'y a rien à convertir: gratuit ou sur mesure. */
export function tierPriceInEur(tier: EventTier, eurRate: number, from?: EventTier): string | null {
	const amount = tierAmount(tier, { currency: 'EUR', eurRate }, from)
	return amount ? formatPrice(amount, 'EUR') : null
}

/** Le montant d'un prix Stripe dans la devise demandée, `null` si aucun plan ne le porte. */
export function priceIdAmount(priceId: string, pricing: Pricing): number | null {
	for (const [tier, config] of Object.entries(EVENT_TIER) as [
		EventTier,
		(typeof EVENT_TIER)[EventTier],
	][]) {
		if (config.priceId === priceId) return tierAmount(tier, pricing)
		for (const [from, upgradeId] of Object.entries(config.upgradePriceId ?? {})) {
			if (upgradeId === priceId) return tierAmount(tier, pricing, from as EventTier)
		}
	}
	return null
}
