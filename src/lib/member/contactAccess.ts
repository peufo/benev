/** Les rôles en simples chaînes: ce module est aussi chargé côté client, loin de `#lib/server`. */
type Actor = { roles: readonly string[] }
type Target = { userId: string | null; roles: readonly string[] }

/**
 * Qui corrige les coordonnées d'une fiche. Un·e responsable s'en tient à ce que personne d'autre ne
 * peut corriger: une fiche sans compte, et sans rôle. L'adresse d'une fiche décide de qui la reprend
 * (`findClaimableMember`): changer celle d'un·e admin invité·e reviendrait à s'en donner le rôle.
 */
export function canEditContact(actor: Actor | null | undefined, target: Target): boolean {
	if (!actor) return false
	if (actor.roles.includes('admin')) return true
	return actor.roles.includes('leader') && !target.userId && !target.roles.includes('leader')
}

/**
 * Une fois la fiche reliée, l'adresse est celle du compte, seul à pouvoir la prouver. La changer ici
 * enverrait les courriels du membre à une adresse que sa fiche présenterait comme vérifiée.
 */
export const canEditContactEmail = (target: Pick<Target, 'userId'>): boolean => !target.userId
