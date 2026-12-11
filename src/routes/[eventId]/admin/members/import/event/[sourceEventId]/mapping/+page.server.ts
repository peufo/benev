import { getSourceEvent } from '#lib/server/memberImport.js'
import { memberTable } from '#lib/member/import/index.js'
import { getMembers, isMembersFilterKey } from '../../../../getMembers.server'

export const load = async ({ locals, url, parent, params: { eventId, sourceEventId } }) => {
	// Le layout garde l'évènement cible.
	await parent()
	const sourceEvent = await getSourceEvent(sourceEventId, eventId, locals)

	const filters = new URLSearchParams(
		[...url.searchParams].filter(([key]) => isMembersFilterKey(key))
	)
	// `getMembers` ne lit que `searchParams`: l'origine de cette URL n'est jamais consultée.
	const query = new URL(`?${filters}`, 'https://benev.invalid')
	query.searchParams.set('all', 'true')
	const { members } = await getMembers(sourceEvent, query)

	return {
		sourceEvent: { id: sourceEvent.id, name: sourceEvent.name },
		table: memberTable(members, sourceEvent.memberFields),
		// Les filtres font partie de la source: d'autres filtres donnent d'autres lignes, sur
		// lesquelles les corrections et les cases décochées ne tomberaient plus juste.
		sourceKey: `event:${sourceEvent.id}?${filters}`,
	}
}
