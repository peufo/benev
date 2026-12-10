/** Les rôles en simples chaînes: ce module est aussi chargé côté client, loin de `#lib/server`. */
type Actor = { roles: readonly string[]; leaderOf: readonly { id: string }[] }

/** Qui gère un secteur, ses créneaux et ses inscriptions: ses responsables et les admins. */
export function isLeaderOfTeam(actor: Actor | null | undefined, teamId: string): boolean {
	if (!actor) return false
	return actor.roles.includes('admin') || actor.leaderOf.some(({ id }) => id === teamId)
}
