export const CURRENCIES = ['CHF', 'EUR'] as const
export type Currency = (typeof CURRENCIES)[number]

const CURRENCY_SYMBOL: Record<Currency, string> = { CHF: 'CHF', EUR: '€' }

/** L'espace est insécable: un montant ne se sépare pas de sa devise en fin de ligne. */
export function formatPrice(amount: number, currency: Currency): string {
	return `${amount}\u00A0${CURRENCY_SYMBOL[currency]}`
}

export type Pricing = {
	/** Celle du paiement. Les prix, eux, s'affichent toujours en francs, la devise de référence. */
	currency: Currency
	/** Francs pour un euro. */
	eurRate: number
}

/**
 * Arrondi à l'euro supérieur, jamais au plus proche: payer en euros ne doit pas revenir moins cher
 * que payer en francs.
 */
export function convertFromChf(amount: number, { currency, eurRate }: Pricing): number {
	return currency === 'EUR' ? Math.ceil(amount / eurRate) : amount
}

const EURO_REGIONS = new Set(
	'AD AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MC ME MT NL PT SI SK SM VA XK'.split(' ')
)
const FRANC_REGIONS = new Set(['CH', 'LI'])

/**
 * Déduit la devise des régions annoncées par `Accept-Language`. Une région suisse l'emporte où
 * qu'elle soit dans la liste: un navigateur en français installé en Suisse annonce souvent `fr-FR`
 * en plus de `fr-CH`.
 */
export function detectCurrency(acceptLanguage: string | null): Currency {
	// La région seulement: dans un simple `fr` ou `de`, rien ne dit de quel pays on lit.
	const regions = [...(acceptLanguage ?? '').matchAll(/-([a-z]{2})\b/gi)].map(([, region]) =>
		region.toUpperCase()
	)
	if (regions.some((region) => FRANC_REGIONS.has(region))) return 'CHF'
	return regions.some((region) => EURO_REGIONS.has(region)) ? 'EUR' : 'CHF'
}
