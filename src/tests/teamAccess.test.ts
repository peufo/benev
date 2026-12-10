import { describe, expect, it } from 'vitest'
import { isLeaderOfTeam } from '#lib/team/teamAccess.js'

describe('isLeaderOfTeam', () => {
	it('ouvre à un·e responsable ses secteurs, et eux seuls', () => {
		const leader = { roles: ['leader', 'member'], leaderOf: [{ id: 'bar' }] }
		expect(isLeaderOfTeam(leader, 'bar')).toBe(true)
		expect(isLeaderOfTeam(leader, 'cuisine')).toBe(false)
	})

	it('ouvre tous les secteurs aux admins, aucun aux bénévoles', () => {
		expect(isLeaderOfTeam({ roles: ['admin', 'leader', 'member'], leaderOf: [] }, 'bar')).toBe(true)
		expect(isLeaderOfTeam({ roles: ['member'], leaderOf: [] }, 'bar')).toBe(false)
		expect(isLeaderOfTeam(undefined, 'bar')).toBe(false)
	})
})
