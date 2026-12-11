import { detectCurrency, type Pricing } from '#lib/currency.js'

const ECB_RATES_URL = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml'
/** Sert tant que la BCE n'a pas répondu: un tarif ne doit ni attendre son cours, ni en dépendre. */
const FALLBACK_EUR_RATE = 0.93
const RATE_TTL = 12 * 3_600_000
const RETRY_DELAY = 10 * 60_000

let eurRate = FALLBACK_EUR_RATE
let refreshAt = 0

/** Rend le dernier cours connu sans attendre, et lance son rafraîchissement quand il a vieilli. */
export function getEurRate(): number {
	if (Date.now() >= refreshAt) {
		refreshAt = Date.now() + RETRY_DELAY
		void refreshEurRate()
	}
	return eurRate
}

async function refreshEurRate() {
	try {
		const response = await fetch(ECB_RATES_URL, { signal: AbortSignal.timeout(5_000) })
		if (!response.ok) throw new Error(`HTTP ${response.status}`)
		eurRate = parseEurRate(await response.text())
		refreshAt = Date.now() + RATE_TTL
	} catch (err) {
		console.error('Cours EUR/CHF indisponible, le dernier connu reste en vigueur', err)
	}
}

/** Le taux fixe un montant encaissé: hors de ces bornes, mieux vaut garder le précédent. */
export function parseEurRate(xml: string): number {
	const rate = Number(/currency=['"]CHF['"]\s+rate=['"]([\d.]+)['"]/.exec(xml)?.[1])
	if (!(rate > 0.5 && rate < 2)) throw new Error('Cours EUR/CHF illisible')
	return rate
}

/** L'affichage et l'encaissement passent tous deux par ici: ils ne peuvent pas diverger. */
export function getPricing(request: Request): Pricing {
	return {
		currency: detectCurrency(request.headers.get('accept-language')),
		eurRate: getEurRate(),
	}
}
