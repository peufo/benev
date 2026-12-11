import { expect, test } from '@playwright/test'
import { gotoHydrated } from './hydrated'

// Le montant en euros suit le cours du jour: seule sa forme est vérifiée ici, le calcul l'est en
// test unitaire.
const inEuros = /ou\s+\d+\s€/

for (const { locale, euros } of [
	{ locale: 'fr-FR', euros: true },
	{ locale: 'fr-BE', euros: true },
	{ locale: 'fr-CH', euros: false },
]) {
	test.describe(`Tarifs lus depuis ${locale}`, () => {
		test.use({ locale })

		test(
			euros ? "l'euro suit le prix en francs" : 'le prix est en francs seulement',
			async ({ page }) => {
				await gotoHydrated(page, '/')
				const pricing = page.locator('#pricing')
				await expect(pricing).toContainText(/99\s+CHF/)
				if (euros) await expect(pricing).toContainText(inEuros)
				else await expect(pricing).not.toContainText('€')
			}
		)
	})
}
