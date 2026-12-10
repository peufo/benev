import { describe, expect, it } from 'vitest'
import { canEditContact, canEditContactEmail } from '#lib/member/contactAccess.js'

const admin = { roles: ['admin', 'leader', 'member'] }
const leader = { roles: ['leader', 'member'] }
const member = { roles: ['member'] }

const guest = { userId: null, ...member }

describe('canEditContact', () => {
	it('laisse un·e responsable corriger une fiche sans compte et sans rôle', () => {
		expect(canEditContact(leader, guest)).toBe(true)
	})

	it('lui refuse une fiche reliée à un compte', () => {
		expect(canEditContact(leader, { userId: 'u1', ...member })).toBe(false)
	})

	it("lui refuse une fiche invitée qui porte un rôle: l'adresse suffirait à la reprendre", () => {
		expect(canEditContact(leader, { userId: null, ...admin })).toBe(false)
		expect(canEditContact(leader, { userId: null, ...leader })).toBe(false)
	})

	it('ouvre toutes les fiches aux admins, aucune aux bénévoles', () => {
		expect(canEditContact(admin, { userId: 'u1', ...admin })).toBe(true)
		expect(canEditContact(member, guest)).toBe(false)
		expect(canEditContact(undefined, guest)).toBe(false)
	})
})

describe('canEditContactEmail', () => {
	it("réserve au compte l'adresse d'une fiche reliée", () => {
		expect(canEditContactEmail({ userId: null })).toBe(true)
		expect(canEditContactEmail({ userId: 'u1' })).toBe(false)
	})
})
