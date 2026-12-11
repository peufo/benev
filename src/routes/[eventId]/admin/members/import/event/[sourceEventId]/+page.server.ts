import { ensureFieldsWithFilterAreVisibles } from 'fuma/server'
import { prisma } from '#lib/server/index.js'
import { getSourceEvent } from '#lib/server/memberImport.js'
import { getMembers, isMembersFilterKey } from '../../../getMembers.server'

export const load = async ({ locals, url, parent, params: { eventId, sourceEventId } }) => {
	// Le layout garde l'évènement cible.
	await parent()
	const { memberFields, ...sourceEvent } = await getSourceEvent(sourceEventId, eventId, locals)
	ensureFieldsWithFilterAreVisibles('members', url, isMembersFilterKey)

	const [{ members, stats }, memberCount, sourceTeams] = await Promise.all([
		getMembers({ ...sourceEvent, memberFields }, url),
		prisma.member.count({ where: { eventId: sourceEventId } }),
		prisma.team.findMany({
			where: { eventId: sourceEventId },
			select: { id: true, name: true },
			orderBy: { name: 'asc' },
		}),
	])

	return {
		sourceEvent: { id: sourceEvent.id, name: sourceEvent.name },
		// `teams` et `fields` sont ceux de l'évènement cible, servis par les layouts.
		sourceTeams,
		sourceFields: memberFields,
		members,
		selectedCount: stats.nbMembers,
		memberCount,
	}
}
