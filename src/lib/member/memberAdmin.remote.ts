import { error } from '@sveltejs/kit'
import { form, getRequestEvent } from '$app/server'
import z from 'zod'
import { modelUserContactUpdate } from '#lib/models/index.js'
import {
	createLog,
	getMemberProfile,
	notifyTierQuotaIfNeeded,
	permission,
	prisma,
	sendInviteEmail,
	sendInvitesReleasedByRole,
} from '#lib/server/index.js'
// Jamais depuis le baril: la fabrique s'appelle à l'évaluation du module, or le cycle l'y
// laisserait à `undefined` selon le point d'entrée.
import { createRateLimit } from '#lib/server/rateLimit.js'
import { canEditContact, canEditContactEmail } from './contactAccess'
import { diffChanges, hasChanges, projectMemberContact } from '#lib/log/index.js'

/**
 * Formulaires d'administration d'un membre. Ils sont montés depuis
 * `[eventId]/admin/members/[memberId]`, d'où `params.memberId`.
 *
 * Chacun relit le membre avant d'écrire: le journal a besoin de l'état précédent, qu'un `update`
 * seul ne rend jamais.
 */

/**
 * Les `params` d'une fonction distante sont ceux de la page appelante, que le client déclare: un
 * droit vérifié sur `eventId` ne vaut rien pour un `memberId` d'un autre évènement.
 */
async function findEventMember(eventId: string) {
	const { params } = getRequestEvent()
	const member = await prisma.member.findUnique({ where: { id: params.memberId!, eventId } })
	if (!member) error(404, 'Ce membre est introuvable')
	return member
}

export const setMemberIsAdmin = form(
	z.object({ isAdmin: z.boolean().default(false) }),
	async (data) => {
		const { locals, params } = getRequestEvent()
		const eventId = params.eventId!
		const actor = await permission.owner(eventId, locals)
		const before = await findEventMember(eventId)
		const member = await prisma.member.update({ where: { id: before.id }, data })
		if (before.isAdmin !== member.isAdmin)
			await createLog('member_role', {
				member,
				actor,
				isAdmin: { before: { isAdmin: before.isAdmin }, after: { isAdmin: member.isAdmin } },
			})
		if (member.isAdmin) await sendInvitesReleasedByRole(eventId, [member.id], actor)
		return member
	}
)

export const setMemberIsValidedByEvent = form(
	z.object({ isValidedByEvent: z.boolean().default(false) }),
	async (data) => {
		const { locals, params } = getRequestEvent()
		const eventId = params.eventId!
		const actor = await permission.leader(eventId, locals)
		const { id } = await findEventMember(eventId)
		const member = await prisma.member.update({ where: { id }, data })
		if (data.isValidedByEvent) await notifyTierQuotaIfNeeded(eventId)
		await createLog('member_validated', {
			member,
			actor,
			isValidedByEvent: member.isValidedByEvent,
		})
	}
)

export const updateMemberContact = form(modelUserContactUpdate, async (data) => {
	const { locals, params } = getRequestEvent()
	const eventId = params.eventId!
	const actor = await permission.leader(eventId, locals)
	const { id } = await findEventMember(eventId)
	const before = await getMemberProfile({ id })
	if (!canEditContact(actor, before))
		error(
			403,
			before.userId
				? 'Ce membre a un compte: ses coordonnées se modifient depuis son compte'
				: "Seul·e un·e administrateur·ice peut modifier les coordonnées d'un membre qui a un rôle"
		)
	if (!canEditContactEmail(before) && data.email !== undefined && data.email !== before.email)
		error(403, "L'adresse de ce membre est celle de son compte: elle se change depuis celui-ci")
	const member = await prisma.member.update({ where: { id }, data })
	const contact = diffChanges(projectMemberContact(before), projectMemberContact(member))
	if (hasChanges(contact)) await createLog('member_update', { member, actor, contact })
	return member
})

/**
 * Chaque demande met un message dans la file SMTP et écrit une ligne de journal: sans borne, le
 * bouton suffit à inonder les deux, et la boîte du membre visé avec.
 */
const isResendInviteRateLimited = createRateLimit({ windowMs: 15 * 60_000, max: 3 })

/**
 * L'invitation rejouée à la demande — le cas de l'adresse corrigée après coup. Rien n'est écrit
 * sur le membre: seul le message repart.
 */
export const resendInvite = form(async () => {
	const { locals, params } = getRequestEvent()
	const eventId = params.eventId!
	const author = await permission.leader(eventId, locals)
	const member = await prisma.member.findUniqueOrThrow({
		where: { id: params.memberId!, eventId },
		include: { event: { select: { name: true } } },
	})

	// Garde-fous serveur: la fiche n'offre le bouton dans aucun de ces deux cas.
	if (!member.email) error(400, "Ce membre n'a pas d'adresse email")
	if (member.userId) error(400, 'Ce membre a déjà lié un compte benevio')
	if (isResendInviteRateLimited(member.id))
		error(429, 'Invitation déjà renvoyée: réessaie dans quelques minutes')

	await sendInviteEmail({ ...member, email: member.email }, author)
	if (member.invitePendingAt)
		await prisma.member.update({ where: { id: member.id }, data: { invitePendingAt: null } })
	await createLog('member_invite', { member, actor: author, sendEmail: true, resent: true })
})
