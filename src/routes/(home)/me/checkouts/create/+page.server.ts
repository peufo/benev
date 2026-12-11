import { getUserOrRedirect, checkout } from '#lib/server/index.js'
import { getPricing } from '#lib/server/currency.js'
import { CURRENCIES, type Currency } from '#lib/currency.js'
import { priceIdAmount } from '#lib/tierPrice.js'

export const load = async ({ url, locals, request }) => {
	const user = await getUserOrRedirect(url, locals)
	const pricing = getPricing(request)
	const asked = CURRENCIES.find((currency) => currency === url.searchParams.get('currency'))
	const currency = asked ?? pricing.currency
	const { clientSecret } = await checkout.create(user, url, { ...pricing, currency })

	const other: Currency = currency === 'CHF' ? 'EUR' : 'CHF'
	const amount = priceIdAmount(url.searchParams.get('price') ?? '', { ...pricing, currency: other })
	return { clientSecret, alternative: amount === null ? null : { currency: other, amount } }
}
