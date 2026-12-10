import { expect, test } from '@playwright/test'
import { useEvent } from './event'
import {
	prisma,
	seedInvitedMember,
	seedMember,
	seedPeriod,
	seedTeam,
	seedUser,
	signIn,
} from './seed'
import { gotoHydrated } from './hydrated'
import { sharedPage } from './sharedPage'

/**
 * Le journal est ouvert aux responsables: tout ce qu'il montre (coordonnées, rôles, champs de
 * profil) se lit déjà sur la fiche d'un membre, qu'ils ouvrent. Rien d'autre ne couvre cette
 * ouverture: le reste du parcours se joue en propriétaire.
 */
test.describe.serial("Journal d'un responsable", () => {
	const event = useEvent('Journalerie')
	const page = sharedPage()
	const leadPage = sharedPage()

	test('Préparation: un évènement, un secteur, un·e responsable invité·e', async () => {
		await signIn(page, await seedUser('Boss'))
		// L'évènement reste créé par l'interface: c'est lui qui écrit la ligne de journal lue plus bas.
		await event.create(page)

		const team = await seedTeam(event.eventId, 'Alpha')
		const lead = await seedUser('Lead')
		await seedInvitedMember(event.eventId, {
			firstName: 'Lead',
			lastName: 'The Tester',
			email: lead.email,
			leaderOf: [team.id],
		})
		await signIn(leadPage, lead)
	})

	test("Le responsable rejoint l'évènement", async () => {
		// L'adhésion relie la fiche semée au compte, son adresse étant vérifiée, et c'est elle
		// qui écrit la ligne que porte le fil du membre.
		await gotoHydrated(leadPage, `/${event.eventId}/register`)
		const accept = leadPage.getByRole('button', { name: 'Oui je le veux !' })
		await expect(accept).toBeVisible()
		await accept.click()
		await expect(accept).toBeHidden()
	})

	test('Il lit le journal, dans le tableau de bord comme sur une fiche', async () => {
		await gotoHydrated(leadPage, `/${event.eventId}/admin/dashboard`)
		const entries = leadPage.locator('#journal').getByRole('listitem')
		await expect(entries.filter({ hasText: "a créé l'évènement" })).toHaveCount(1)

		// Le fil de la fiche ne porte que le membre ouvert: la création de l'évènement en sort.
		await gotoHydrated(leadPage, `/${event.eventId}/admin/members`)
		await leadPage
			.getByRole('link', { name: /Lead The Tester/ })
			.first()
			.click()
		const memberEntries = leadPage.locator('#journal').getByRole('listitem')
		await expect(memberEntries.filter({ hasText: "a accepté l'invitation" })).toHaveCount(1)
		await expect(memberEntries.filter({ hasText: "a créé l'évènement" })).toHaveCount(0)
	})
})

/**
 * L'adresse d'une fiche sans compte décide de qui la reprend: un·e responsable qui changerait celle
 * d'un·e admin invité·e s'en donnerait le rôle. L'interface cache le geste, le serveur le refuse.
 */
test.describe.serial("Les coordonnées vues d'un responsable", () => {
	const event = useEvent('Coordonnerie')
	const ownerPage = sharedPage()
	const leadPage = sharedPage()
	let guestId: string
	let guestAdminId: string
	let linkedId: string
	let linkedEmail: string

	const memberUrl = (id: string) => `/${event.eventId}/admin/members/${id}`
	const editLink = 'a[href*="form_member_contact"]'

	test('Préparation: une fiche invitée, un·e admin invité·e, un membre relié', async () => {
		await signIn(ownerPage, await seedUser('Boss'))
		await event.create(ownerPage)

		const team = await seedTeam(event.eventId, 'Alpha')
		const lead = await seedUser('Lead')
		await seedMember(event.eventId, lead, { leaderOf: [team.id] })
		await signIn(leadPage, lead)

		const guest = { firstName: 'Gordon', lastName: 'Freeman', email: 'gordon@benevio.test' }
		guestId = (await seedInvitedMember(event.eventId, guest)).id
		const admin = { firstName: 'Alyx', lastName: 'Vance', email: 'alyx@benevio.test' }
		guestAdminId = (await seedInvitedMember(event.eventId, admin)).id
		await prisma.member.update({ where: { id: guestAdminId }, data: { isAdmin: true } })
		const linked = await seedUser('Barney')
		linkedEmail = linked.email
		linkedId = (await seedMember(event.eventId, linked)).id
	})

	test("Il corrige l'adresse d'une fiche sans compte", async () => {
		await gotoHydrated(leadPage, memberUrl(guestId))
		await leadPage.locator(editLink).click()
		const drawer = leadPage.getByRole('dialog')
		await drawer.getByLabel('Email').fill('freeman@benevio.test')
		await drawer.getByRole('button', { name: 'Valider' }).click()
		await expect(leadPage.getByText('Contact mis à jour')).toBeVisible()
	})

	test("Le geste n'est pas offert sur une fiche reliée ou qui porte un rôle", async () => {
		for (const id of [linkedId, guestAdminId]) {
			await gotoHydrated(leadPage, memberUrl(id))
			await expect(leadPage.locator('#member')).toBeVisible()
			await expect(leadPage.locator(editLink)).toHaveCount(0)
		}
	})

	test("L'appel direct est refusé", async () => {
		for (const [id, message] of [
			[linkedId, 'Ce membre a un compte'],
			[guestAdminId, 'un membre qui a un rôle'],
		]) {
			await leadPage.route('**/_app/remote/**', (route) => {
				const headers = route.request().headers()
				const pathname = headers['x-sveltekit-pathname']
				if (pathname) headers['x-sveltekit-pathname'] = pathname.replace(guestId, id)
				return route.continue({ headers })
			})
			try {
				await gotoHydrated(leadPage, memberUrl(guestId))
				await leadPage.locator(editLink).click()
				const drawer = leadPage.getByRole('dialog')
				await drawer.getByLabel('Email').fill('vole@benevio.test')
				await drawer.getByRole('button', { name: 'Valider' }).click()
				await expect(leadPage.getByText(message)).toBeVisible()
			} finally {
				await leadPage.unroute('**/_app/remote/**')
			}
		}
		const emails = await prisma.member.findMany({
			where: { id: { in: [linkedId, guestAdminId] } },
			select: { email: true },
		})
		expect(emails.map(({ email }) => email).sort()).toEqual(
			['alyx@benevio.test', linkedEmail].sort()
		)
	})

	test("Un·e admin modifie une fiche reliée, sauf l'adresse", async () => {
		await gotoHydrated(ownerPage, memberUrl(linkedId))
		await ownerPage.locator(editLink).click()
		const drawer = ownerPage.getByRole('dialog')
		await expect(drawer.getByLabel('Email')).toHaveCount(0)
		await drawer.getByLabel('Téléphone').fill('+41790000000')
		await drawer.getByRole('button', { name: 'Valider' }).click()
		await expect(ownerPage.getByText('Contact mis à jour')).toBeVisible()

		const member = await prisma.member.findUniqueOrThrow({ where: { id: linkedId } })
		expect(member).toMatchObject({ phone: '+41790000000', email: linkedEmail })
	})
})

/** Les chiffres du tableau de bord et la liste qu'il ouvre parlent des mêmes secteurs. */
test.describe.serial("Le tableau de bord d'un responsable", () => {
	const event = useEvent('Compterie')
	const ownerPage = sharedPage()
	const leadPage = sharedPage()

	test('Préparation: deux secteurs, une demande dans chacun', async () => {
		await signIn(ownerPage, await seedUser('Boss'))
		await event.create(ownerPage)

		const alpha = await seedTeam(event.eventId, 'Alpha', 'published')
		const beta = await seedTeam(event.eventId, 'Beta', 'published')
		const lead = await seedUser('Lead')
		await seedMember(event.eventId, lead, { leaderOf: [alpha.id] })
		await signIn(leadPage, lead)

		for (const [team, firstName] of [
			[alpha, 'Gordon'],
			[beta, 'Alyx'],
		] as const) {
			const period = await seedPeriod(team.id)
			const member = await seedInvitedMember(event.eventId, { firstName, lastName: 'Tester' })
			await prisma.subscribe.create({
				data: { periodId: period.id, memberId: member.id, state: 'request', createdBy: 'user' },
			})
		}
	})

	test('Il ne compte que ses secteurs', async () => {
		await gotoHydrated(leadPage, `/${event.eventId}/admin/dashboard`)
		await expect(leadPage.locator('#teams')).toContainText('1 secteur à ta charge · 1 créneau')
	})

	test("Le lien des demandes s'en tient à ses secteurs", async () => {
		const link = leadPage.locator('#validations a[href*="/admin/subscribes"]')
		// Le lien s'ouvre dans un nouvel onglet: sa cible se visite ici.
		await gotoHydrated(leadPage, (await link.getAttribute('href'))!)
		const rows = leadPage.locator('tbody tr')
		await expect(rows.filter({ hasText: 'Gordon' })).toHaveCount(1)
		await expect(rows.filter({ hasText: 'Alyx' })).toHaveCount(0)
	})

	test("La propriétaire compte tous les secteurs de l'évènement", async () => {
		await gotoHydrated(ownerPage, `/${event.eventId}/admin/dashboard`)
		await expect(ownerPage.locator('#teams')).toContainText('2 secteurs · 2 créneaux')
	})
})

/**
 * Un·e responsable lit tout l'évènement mais ne gère que ses secteurs: hors d'eux, aucun geste que
 * le serveur refuserait n'est proposé. Chaque étape compare au secteur qui lui revient, sans quoi
 * un geste disparu pour tout le monde passerait pour une réussite.
 */
test.describe.serial("Hors de ses secteurs, l'interface est en lecture seule", () => {
	const event = useEvent('Lecterie')
	const ownerPage = sharedPage()
	const leadPage = sharedPage()
	const own = { teamId: '', periodId: '', memberId: '' }
	const other = { teamId: '', periodId: '', memberId: '' }

	const adminUrl = (path: string) => `/${event.eventId}/admin/${path}`
	const menu = 'svg.lucide-ellipsis'

	test('Préparation: un secteur à soi, un secteur voisin', async () => {
		await signIn(ownerPage, await seedUser('Boss'))
		await event.create(ownerPage)

		for (const [target, teamName, firstName] of [
			[own, 'Alpha', 'Gordon'],
			[other, 'Beta', 'Alyx'],
		] as const) {
			const team = await seedTeam(event.eventId, teamName, 'published')
			const period = await seedPeriod(team.id, { inDays: 1 })
			const member = await seedInvitedMember(event.eventId, { firstName, lastName: 'Tester' })
			await prisma.subscribe.create({
				data: { periodId: period.id, memberId: member.id, state: 'request', createdBy: 'user' },
			})
			Object.assign(target, { teamId: team.id, periodId: period.id, memberId: member.id })
		}
		const lead = await seedUser('Lead')
		await seedMember(event.eventId, lead, { leaderOf: [own.teamId] })
		await signIn(leadPage, lead)
	})

	test('Le créneau voisin se lit, le sien se modifie', async () => {
		const drawer = leadPage.getByRole('dialog')

		await gotoHydrated(leadPage, adminUrl(`teams/${other.teamId}?form_period=${other.periodId}`))
		await expect(drawer).toContainText('Beta')
		await expect(drawer).toContainText('lecture seule')
		await expect(drawer).toContainText('Alyx Tester')
		await expect(drawer.getByRole('button', { name: 'Valider' })).toHaveCount(0)
		await expect(drawer.getByRole('button', { name: 'Inscrire un membre' })).toHaveCount(0)
		await expect(drawer.locator(menu)).toHaveCount(0)

		await gotoHydrated(leadPage, adminUrl(`teams/${own.teamId}?form_period=${own.periodId}`))
		await expect(drawer.getByRole('button', { name: 'Valider' })).toBeVisible()
		await expect(drawer.getByRole('button', { name: 'Inscrire un membre' })).toBeVisible()
		await expect(drawer.locator(menu)).toHaveCount(1)
	})

	test('Le choix du secteur ne propose que les siens', async () => {
		await leadPage.getByRole('dialog').getByRole('button', { name: 'Secteur' }).click()
		await expect(leadPage.getByRole('option', { name: 'Alpha' })).toBeVisible()
		await expect(leadPage.getByRole('option', { name: 'Beta' })).toHaveCount(0)
	})

	test("Les inscriptions voisines s'affichent sans menu ni réponse à donner", async () => {
		await gotoHydrated(leadPage, adminUrl('subscribes'))
		const rows = leadPage.locator('tbody tr')
		const neighbour = rows.filter({ hasText: 'Alyx' })
		await expect(neighbour).toHaveCount(1)
		await expect(neighbour.locator(menu)).toHaveCount(0)
		await expect(neighbour.locator('.animate-ping')).toHaveCount(0)

		const mine = rows.filter({ hasText: 'Gordon' })
		await expect(mine.locator(menu)).toHaveCount(1)
		await expect(mine.locator('.animate-ping')).toHaveCount(1)
	})

	test("La fiche d'un membre suit la même règle", async () => {
		await gotoHydrated(leadPage, adminUrl(`members/${other.memberId}`))
		await expect(leadPage.locator('#subscibes').locator(menu)).toHaveCount(0)

		await gotoHydrated(leadPage, adminUrl(`members/${own.memberId}`))
		await expect(leadPage.locator('#subscibes').locator(menu)).toHaveCount(1)
	})

	for (const [axis, stack] of [
		['x', '.stack-row'],
		['y', '.stack-col'],
	]) {
		test(`Le planning (axe ${axis}) ne se dessine que dans ses secteurs`, async () => {
			await gotoHydrated(leadPage, adminUrl(`plan?axis=${axis}&cursor=${new Date().toJSON()}`))
			const card = ({ periodId }: typeof own) => leadPage.locator(`[id="${periodId}"]`)
			await expect(card(other)).toBeAttached()
			await expect(card(other).locator('.drag-button')).toHaveCount(0)
			await expect(card(own).locator('.drag-button')).toHaveCount(3)

			const ghost = leadPage.locator('#ghost_create_period')
			const stackOf = (target: typeof own) => leadPage.locator(stack).filter({ has: card(target) })
			// Tiré de l'évènement plutôt que du curseur: la pile est plus large que l'écran, et son
			// centre peut tomber sur une carte.
			await stackOf(own).dispatchEvent('mousemove')
			await expect(ghost).toBeAttached()
			await stackOf(other).dispatchEvent('mousemove')
			await expect(ghost).toHaveCount(1)
			await stackOf(own).locator('..').dispatchEvent('mouseleave')
			await expect(ghost).toHaveCount(0)

			await expect(leadPage.locator('a[href*="form_team"]')).toHaveCount(0)
		})
	}

	test('Le menu ne montre que les pages ouvertes au rôle', async () => {
		for (const [page, count] of [
			[leadPage, 0],
			[ownerPage, 1],
		] as const) {
			await gotoHydrated(page, adminUrl('dashboard'))
			await expect(page.getByRole('link', { name: 'Planification', exact: true })).toHaveCount(1)
			await expect(page.getByRole('link', { name: 'Configuration', exact: true })).toHaveCount(
				count
			)
			await expect(page.getByRole('link', { name: 'Publications', exact: true })).toHaveCount(count)
			await expect(page.getByText('Salut 👋')).toHaveCount(count)
		}
	})

	test('La propriétaire garde tous les gestes, partout', async () => {
		await gotoHydrated(ownerPage, adminUrl(`teams/${other.teamId}?form_period=${other.periodId}`))
		const drawer = ownerPage.getByRole('dialog')
		await expect(drawer.getByRole('button', { name: 'Valider' })).toBeVisible()
		await expect(drawer.locator(menu)).toHaveCount(1)

		await gotoHydrated(ownerPage, adminUrl(`plan?cursor=${new Date().toJSON()}`))
		await expect(ownerPage.locator(`[id="${other.periodId}"]`).locator('.drag-button')).toHaveCount(
			3
		)
		await expect(ownerPage.locator('a[href*="form_team"]')).toHaveCount(1)
	})
})
