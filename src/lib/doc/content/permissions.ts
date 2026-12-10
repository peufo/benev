import type { MemberRole } from '#lib/server/index.js'

/**
 * `true` accordé · `false` refusé · `undefined` paramétrable par l'organisateur·ice · une chaîne
 * pour une permission conditionnelle, dont le texte est la condition.
 */
export type Permission = boolean | string | undefined

/** Les quatre rôles de la matrice, dans l'ordre décroissant de droits. `root` n'en est pas. */
export const PERMISSION_ROLES = [
	'owner',
	'admin',
	'leader',
	'member',
] as const satisfies readonly Exclude<MemberRole, 'root'>[]

export type PermissionRow = {
	label: string
	/** Une valeur par rôle, dans l'ordre de `PERMISSION_ROLES`. */
	values: [Permission, Permission, Permission, Permission]
}

/**
 * Source unique de la matrice « qui peut faire quoi »: `WhoCanDoWhat.svelte` la rend en tableau
 * HTML, `permissionsMarkdown()` en tableau markdown pour la surface lisible par les machines.
 */
export const PERMISSIONS: PermissionRow[] = [
	{ label: 'Nommer des administrateur·ices', values: [true, false, false, false] },
	{
		label: "Publier, archiver ou repasser l'évènement en brouillon",
		values: [true, false, false, false],
	},
	{
		label: "Accéder à l'évènement en brouillon ou archivé",
		values: [true, true, true, "Seulement le tunnel d'inscription, sur invitation"],
	},
	{ label: "Supprimer l'évènement", values: [true, false, false, false] },
	{ label: "Configurer l'évènement", values: [true, true, false, false] },
	{ label: "Dupliquer l'évènement", values: [true, true, false, false] },
	{ label: 'Modifier les pages et les modèles de badge', values: [true, true, false, false] },
	{ label: 'Créer et supprimer les secteurs', values: [true, true, false, false] },
	{ label: 'Nommer des responsables de secteurs', values: [true, true, false, false] },
	{
		label: 'Modifier les secteurs (nom, description, etc.)',
		values: [true, true, 'Seulement ses secteurs', false],
	},
	{
		label: 'Valider ou publier un secteur',
		values: [true, true, 'Seulement ses secteurs', false],
	},
	{
		label: 'Gérer les créneaux',
		values: [true, true, 'Seulement les créneaux de ses secteurs', false],
	},
	{ label: 'Supprimer un membre', values: [true, true, 'Soi-même', 'Soi-même'] },
	{
		label: 'Modifier les réponses aux champs de profil',
		values: [true, true, true, 'Son propre profil (sauf les champs en lecture seule)'],
	},
	{
		label: "Modifier les coordonnées d'un membre",
		values: [
			"Oui, sauf l'adresse courriel d'un membre qui a un compte",
			"Oui, sauf l'adresse courriel d'un membre qui a un compte",
			"Seulement d'un membre sans compte et sans rôle",
			'Les siennes, depuis son compte',
		],
	},
	{ label: 'Inviter un nouveau membre', values: [true, true, true, false] },
	{ label: 'Importer des membres', values: [true, true, false, false] },
	{ label: "Approuver la participation d'un membre", values: [true, true, true, false] },
	{
		label: 'Accéder à la liste des membres et des inscriptions',
		values: [true, true, true, false],
	},
	{ label: 'Accéder à la planification', values: [true, true, true, false] },
	{ label: 'Imprimer les badges', values: [true, true, true, false] },
	{
		label: "S'inscrire à un créneau",
		values: [true, true, 'Librement dans ses secteurs, ailleurs comme un membre', undefined],
	},
	{
		label: 'Inscrire un autre membre à un créneau',
		values: [true, true, 'Seulement les créneaux de ses secteurs', false],
	},
	{
		label: 'Annuler une inscription',
		values: [
			'Si initiée par un responsable',
			'Si initiée par un responsable',
			'Si initiée par un responsable, dans ses secteurs',
			"Si initiée par soi-même, et si l'évènement le permet",
		],
	},
	{
		label: 'Confirmer ou décliner une inscription',
		values: [
			'Si initiée par le membre. Confirmer au nom du membre, si initiée par un responsable',
			'Si initiée par le membre. Confirmer au nom du membre, si initiée par un responsable',
			'Dans ses secteurs: si initiée par le membre. Confirmer au nom du membre, si initiée par un responsable',
			"Si initiée par un responsable. Décliner seulement si l'évènement le permet",
		],
	},
]
