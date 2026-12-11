import { describe, expect, it } from 'vitest'
import { convertFromChf, detectCurrency, type Pricing } from '#lib/currency.js'
import { EVENT_TIER } from '#lib/constant/index.js'
import { parseEurRate } from '#lib/server/currency.js'
import { priceIdAmount, tierPrice, tierPriceInEur, tierPriceLabel } from '#lib/tierPrice.js'

const eur = (eurRate: number): Pricing => ({ currency: 'EUR', eurRate })
const chf: Pricing = { currency: 'CHF', eurRate: 0.93 }

describe('convertFromChf', () => {
	it('laisse un prix en francs intact', () => {
		expect(convertFromChf(99, chf)).toBe(99)
	})

	it("arrondit à l'euro supérieur", () => {
		expect(convertFromChf(99, eur(0.9324))).toBe(107)
		expect(convertFromChf(249, eur(0.9324))).toBe(268)
		expect(convertFromChf(0, eur(0.9324))).toBe(0)
	})

	it('ne rend jamais le paiement en euros avantageux', () => {
		for (let rate = 0.8; rate <= 1.2; rate += 0.0007) {
			expect(convertFromChf(99, eur(rate)) * rate).toBeGreaterThanOrEqual(99 - 1e-9)
		}
	})
})

describe('detectCurrency', () => {
	it.each([
		['fr-FR,fr;q=0.9,en-US;q=0.8', 'EUR'],
		['fr-BE,fr;q=0.9', 'EUR'],
		['fr-CH,fr;q=0.9', 'CHF'],
		['fr-FR,fr;q=0.9,fr-CH;q=0.8', 'CHF'],
		['en-US,en;q=0.9', 'CHF'],
		['fr,de;q=0.9', 'CHF'],
		['', 'CHF'],
		[null, 'CHF'],
	])('%s → %s', (header, currency) => {
		expect(detectCurrency(header)).toBe(currency)
	})
})

describe('tierPrice', () => {
	it('écrit le prix de référence en francs, et ce qu’il coûte en euros', () => {
		expect(tierPriceLabel('standard')).toBe('99\u00A0CHF')
		expect(tierPriceInEur('standard', 0.9324)).toBe('107\u00A0€')
	})

	it("n'a rien à convertir pour un plan gratuit ou sur mesure", () => {
		expect(tierPriceInEur('basic', 0.9324)).toBeNull()
		expect(tierPriceInEur('pro', 0.9324)).toBeNull()
		expect(tierPriceLabel('pro')).toBe('Sur mesure')
	})

	it("encaisse ce que le plan affiche, et la différence d'un plan à l'autre", () => {
		const { standard, premium } = EVENT_TIER
		const upgrade = premium.upgradePriceId!.standard!
		expect(priceIdAmount(upgrade, chf)).toBe(150)
		for (const rate of [0.9, 0.9266, 0.9324, 0.9462]) {
			const paid = priceIdAmount(standard.priceId!, eur(rate))! + priceIdAmount(upgrade, eur(rate))!
			expect(paid).toBe(priceIdAmount(premium.priceId!, eur(rate)))
		}
	})

	it('affiche pour un changement de plan ce qui sera encaissé', () => {
		const upgrade = EVENT_TIER.premium.upgradePriceId!.standard!
		expect(tierPrice('premium', 'standard')).toEqual({ value: '150', unit: 'CHF' })
		expect(tierPriceInEur('premium', 0.9324, 'standard')).toBe('161\u00A0€')
		expect(priceIdAmount(upgrade, eur(0.9324))).toBe(161)
	})

	it('ne connaît pas un prix hors des plans', () => {
		expect(priceIdAmount('price_inconnu', eur(0.9324))).toBeNull()
	})
})

describe('parseEurRate', () => {
	it('lit le cours du franc', () => {
		const xml = `<Cube currency='USD' rate='1.0855'/><Cube currency='CHF' rate='0.9324'/>`
		expect(parseEurRate(xml)).toBe(0.9324)
	})

	it('refuse un cours absent ou aberrant', () => {
		expect(() => parseEurRate('<html></html>')).toThrow()
		expect(() => parseEurRate(`<Cube currency='CHF' rate='93.24'/>`)).toThrow()
	})
})
