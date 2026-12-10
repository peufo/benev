import { expect, test } from '@playwright/test'
import { useEvent } from './event'
import { prisma, seedInvitedMember, seedMember, seedTeam, seedUser, signIn } from './seed'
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
