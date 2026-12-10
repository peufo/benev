import { page } from '$app/state'
import { isLeaderOfTeam } from '#lib/team/teamAccess.js'

/**
 * Ce que la personne connectée peut faire dans l'évènement affiché. L'interface s'en sert pour ne
 * proposer que les gestes que le serveur acceptera; lui seul les garde. À lire dans un `$derived`
 * ou dans le gabarit, pour suivre la navigation.
 */
export const isEventAdmin = (): boolean =>
	!!page.data.member?.roles.includes('admin') || !!page.data.userIsRoot

export const canManageTeam = (teamId: string): boolean =>
	!!page.data.userIsRoot || isLeaderOfTeam(page.data.member, teamId)
