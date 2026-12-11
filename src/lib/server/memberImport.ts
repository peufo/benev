import { error } from '@sveltejs/kit'
import { permission, prisma } from '#lib/server/index.js'

/** Les évènements dont `userId` peut lire les membres: ceux qu'il possède ou administre. */
export function getImportableEvents(userId: string) {
	return prisma.event.findMany({
		where: {
			deletedAt: null,
			OR: [{ ownerId: userId }, { members: { some: { userId, isAdmin: true } } }],
		},
		select: { id: true, name: true, startDate: true, _count: { select: { members: true } } },
		// L'édition précédente, la source la plus probable, sort en tête.
		orderBy: [{ startDate: { sort: 'desc', nulls: 'last' } }, { name: 'asc' }],
	})
}

/**
 * L'évènement dont on importe les membres. Les lire demande d'en être admin, en plus de l'être de
 * la cible, mais sans égard à son quota: une édition passée au-delà de son offre reste une source,
 * et `getImportableEvents` la propose.
 */
export async function getSourceEvent(
	sourceEventId: string,
	targetEventId: string,
	locals: App.Locals
) {
	if (sourceEventId === targetEventId)
		error(400, 'Un évènement ne peut pas importer ses propres membres')
	await permission.adminWithoutQuotaCheck(sourceEventId, locals)
	return prisma.event.findUniqueOrThrow({
		where: { id: sourceEventId, deletedAt: null },
		include: { memberFields: { orderBy: { position: 'asc' } } },
	})
}
