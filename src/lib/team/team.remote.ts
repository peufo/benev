import { command, form, getRequestEvent, query } from '$app/server'
import type { Prisma } from '@prisma/client'
import { error, redirect } from '@sveltejs/kit'
import z from 'zod'
import { modelTeam, modelTeamState, modelTeamUpdate } from '#lib/models/index.js'
import { zSearchInEvent } from '#lib/models/form.js'
import {
	createLog,
	permission,
	prisma,
	sendInvitesReleasedByRole,
	sendPendingSubscribeRequests,
	uniqueIssue,
	useAddTeamComputedValues,
} from '#lib/server/index.js'
import { cloneTeam } from '#lib/server/clone.js'
import { shiftDays } from '#lib/wallClock.js'
import { diffChanges, hasChanges, projectTeam } from '#lib/log/index.js'

const NAME_TAKEN = 'Un secteur porte déjà ce nom'

export const createTeam = form(modelTeam, async (data, issue) => {
	const { locals, params } = getRequestEvent()
	const eventId = params.eventId!
	const actor = await permission.admin(eventId, locals)
	const team = await prisma.team
		.create({ data: { ...data, eventId } })
		.catch(uniqueIssue(issue.name(NAME_TAKEN)))
	await createLog('team_create', { team, actor })
	await sendInvitesReleasedByRole(eventId, leaderIds(data.leaders), actor)
	return team
})

/** Les responsables sont journalisés par leurs noms: un diff de cuid ne se lit pas. */
const includeLeadersForLog = {
	leaders: { select: { firstName: true, lastName: true } },
} satisfies Prisma.TeamInclude

export const updateTeam = form(modelTeamUpdate, async ({ leaders, ...data }, issue) => {
	const { locals } = getRequestEvent()
	const member = await permission.leaderOfTeam(data.id, locals)
	const isAdmin = member.roles.includes('admin')
	if (!isAdmin && leaders) error(403)
	const before = await prisma.team.findUniqueOrThrow({
		where: { id: data.id },
		include: includeLeadersForLog,
	})
	const team = await prisma.team
		.update({
			where: { id: data.id },
			include: includeLeadersForLog,
			// Retirer le dernier responsable ne transmet aucune clé, exactement comme un formulaire
			// où `InputLeaders` n'a pas été rendu. C'est le rôle qui tranche: un admin voit toujours
			// le champ, donc l'absence vaut « plus aucun responsable »; pour les autres elle vaut
			// « champ jamais rendu », et la relation ne bouge pas.
			data: { ...data, leaders: isAdmin ? (leaders ?? { set: [] }) : undefined },
		})
		.catch(uniqueIssue(issue.name(NAME_TAKEN)))
	const changes = diffChanges(projectTeam(before), projectTeam(team))
	if (hasChanges(changes)) await createLog('team_update', { team, changes, actor: member })
	if (isAdmin) await sendInvitesReleasedByRole(team.eventId, leaderIds(leaders), member)
	return team
})

const leaderIds = (leaders?: { connect: { id: string }[] } | { set: { id: string }[] }) =>
	(leaders ? ('connect' in leaders ? leaders.connect : leaders.set) : []).map(({ id }) => id)

/**
 * `redirectTo` quitte le secteur côté serveur: rendu depuis son propre volet, le formulaire
 * verrait sinon le `load` de la page rejouer sur un enregistrement qui n'existe plus.
 */
export const deleteTeam = form(
	z.object({ id: z.string(), redirectTo: z.string().optional() }),
	async ({ id, redirectTo }) => {
		const { locals, params } = getRequestEvent()
		const actor = await permission.admin(params.eventId!, locals)
		const team = await prisma.team.delete({ where: { id } })
		await createLog('team_delete', { team, actor })
		if (redirectTo) redirect(303, redirectTo)
		return team
	}
)

export const cloneTeamForm = form(
	z.object({ id: z.string(), deltaDays: z.number().int() }),
	async ({ id, deltaDays }) => {
		const { locals, params } = getRequestEvent()
		const eventId = params.eventId!
		// Rien à journaliser, donc pas d'acteur à exiger: le root, qui voit le bouton, duplique aussi.
		await permission.adminOrRoot(eventId, locals)
		const [teams, team, { timezone }] = await Promise.all([
			prisma.team
				.findMany({ where: { eventId }, select: { name: true } })
				.then((res) => res.map((t) => t.name)),
			prisma.team.findUniqueOrThrow({
				where: { id, eventId },
				include: { periods: true, leaders: true },
			}),
			prisma.event.findUniqueOrThrow({ where: { id: eventId }, select: { timezone: true } }),
		])
		const clone = cloneTeam(team, (date) => shiftDays(date, deltaDays, timezone))
		// leaders are not handle by cloneTeam()
		clone.leaders = { connect: team.leaders.map(({ id }) => ({ id })) }
		return prisma.team.create({
			data: {
				...clone,
				event: { connect: { id: eventId } },
				name: getTeamCopyName(clone.name, teams),
			},
		})
	}
)

/**
 * Le statut a sa propre porte, séparée d'`updateTeam`: quitter le brouillon envoie les demandes
 * d'inscription restées en attente, et un formulaire enregistré par mégarde ne doit pas le faire.
 * Le brouillon est à sens unique, le modèle ne l'accepte pas comme cible: les bénévoles prévenus
 * ne peuvent pas être déprévenus.
 */
export const setTeamState = form(modelTeamState, async ({ id, state }) => {
	const { locals, params } = getRequestEvent()
	const eventId = params.eventId!
	const actor = await permission.leaderOfTeam(id, locals)
	const before = await prisma.team.findUniqueOrThrow({ where: { id, eventId } })
	if (before.state === state) return
	const team = await prisma.team.update({ where: { id }, data: { state } })
	await createLog('team_state', { team, before: before.state, actor })
	if (before.state === 'draft')
		await sendPendingSubscribeRequests({ teamId: team.id }, `${actor.firstName} ${actor.lastName}`)
})

export const reorderTeams = command(z.array(z.string()), async (ids) => {
	const { locals, params } = getRequestEvent()
	await permission.admin(params.eventId!, locals)
	return prisma.$transaction(
		ids.map((id, position) => prisma.team.update({ where: { id }, data: { position } }))
	)
})

function getTeamCopyName(initalName: string, teams: string[]): string {
	const name = initalName.endsWith(' copie') ? initalName : `${initalName} copie`
	if (!teams.includes(name)) return name
	let suffix = 2
	while (teams.includes(`${name} ${suffix}`)) suffix++
	return `${name} ${suffix}`
}

/** Les secteurs que ce membre gère: les autres seraient proposés ici pour être refusés ensuite. */
const managedBy = (member: { id: string; roles: string[] }): Prisma.TeamWhereInput =>
	member.roles.includes('admin') ? {} : { leaders: { some: { id: member.id } } }

export const searchTeams = query(zSearchInEvent, async ({ search, eventId }) => {
	const { locals } = getRequestEvent()
	const member = await permission.leader(eventId, locals)
	return prisma.team.findMany({
		where: { eventId, name: { contains: search }, ...managedBy(member) },
		take: 10,
	})
})

/**
 * Alimente le choix de secteur de `MemberCreateSubscribeDialog`, qui a besoin des périodes et
 * de leur disponibilité: un responsable ne peut inscrire quelqu'un que sur une place libre.
 */
export const searchAvailableTeams = query(zSearchInEvent, async ({ search, eventId }) => {
	const { locals } = getRequestEvent()
	const member = await permission.leader(eventId, locals)
	const addTeamComputedValues = useAddTeamComputedValues({ member, event: member.event })

	return prisma.team
		.findMany({
			where: { eventId, name: { contains: search }, ...managedBy(member) },
			include: {
				leaders: true,
				periods: {
					include: {
						subscribes: { include: { member: { select: { userId: true } } } },
						tags: true,
					},
				},
			},
			take: 10,
		})
		.then((teams) => teams.map(addTeamComputedValues).filter((team) => team.isAvailable))
})
