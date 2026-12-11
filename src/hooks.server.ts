import { auth, closeTransporter, drainEmailQueue } from '#lib/server/index.js'
import { startScheduler, stopScheduler } from '#lib/server/tasks/index.js'
import { getEurRate } from '#lib/server/currency.js'
import { settleBackground } from '#lib/server/background.js'
import { SCHEDULER_DISABLED } from '$app/env/private'
import { building } from '$app/env'
import { sequence, type Handle, type HandleServerError } from '@sveltejs/kit/hooks'
import z from 'zod'
import { normalizeCaughtError } from '#lib/error.js'

// zod finalise ses messages au parse, pas à la construction du schéma: posée ici, au démarrage,
// la locale vaut pour tous les modèles quel que soit leur ordre d'import. `form()` parse côté
// serveur et renvoie au client des issues déjà traduites.
z.config(z.locales.fr())

if (!building && !SCHEDULER_DISABLED) void startScheduler()

// Le premier appel ne rend que le cours de repli: fait ici, aucune page ne l'affiche.
if (!building) getEurRate()

// `adapter-node` n'appelle jamais `process.exit()`: il ferme le serveur HTTP puis émet cet
// évènement, et le processus s'éteint quand la boucle est vide. La file d'emails a donc le temps
// de finir, et ce qu'elle abandonne au-delà du délai laisse une trace dans le journal.
// `removeAllListeners` garde l'inscription idempotente: en dev, Vite réévalue ce module.
process.removeAllListeners('sveltekit:shutdown')
process.on('sveltekit:shutdown', async () => {
	// Le ticker et le travail de fond d'abord: l'un et l'autre peuvent encore mettre des
	// courriels en file.
	await stopScheduler()
	await settleBackground()
	await drainEmailQueue({ timeout: 10_000 })
	closeTransporter()
})

const authentication: Handle = async ({ event, resolve }) => {
	event.locals.auth = auth.handleRequest(event)
	return await resolve(event)
}

export const handle = sequence(authentication)

/**
 * Le filet des messages: un `error(403)` sans texte, une route inconnue ou une erreur imprévue
 * arrivent en français au toast comme à `+error.svelte`. Définir ce hook remplace le log par
 * défaut de SvelteKit, d'où le `console.error` des erreurs imprévues.
 */
export const handleError: HandleServerError = (caught) => {
	if (caught.kind === 'unknown') console.error(caught.error)
	return normalizeCaughtError(caught)
}
