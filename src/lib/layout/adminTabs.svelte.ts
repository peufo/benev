import type { Icon as LucideIcon } from '@lucide/svelte'
import {
	ChartGanttIcon,
	FileTextIcon,
	LayoutDashboardIcon,
	UsersIcon,
	ClipboardListIcon,
	CircleQuestionMarkIcon,
	MapPinnedIcon,
	SettingsIcon,
} from '@lucide/svelte'

import { param } from 'fuma'
import { page } from '$app/state'
import { resolve } from '$app/paths'
import type { ResolvedPathname } from '$app/types'
import { eventPath, withSearch, type EventRouteWithoutParams } from '#lib/eventPath.js'
import { isEventAdmin } from '#lib/pageAccess.js'

type AdminTab = {
	href: ResolvedPathname
	isActive: boolean
	label: string
	icon: typeof LucideIcon
}

export function adminTabs(): AdminTab[] {
	const query = param.without('skip', 'take', 'form_period')
	const getPath = (p: EventRouteWithoutParams) => ({
		href: withSearch(eventPath(p), query),
		isActive: !!page.route.id?.startsWith(`/[eventId]${p}`),
	})

	const adminOnly: AdminTab[] = [
		{
			...getPath('/admin/settings'),
			label: 'Configuration',
			icon: SettingsIcon,
		},
		{
			...getPath('/admin/pages'),
			label: 'Publications',
			icon: FileTextIcon,
		},
	]

	return [
		{
			...getPath('/admin/dashboard'),
			label: 'Tableau de bord',
			icon: LayoutDashboardIcon,
		},
		{
			...getPath('/admin/teams'),
			label: 'Secteurs',
			icon: MapPinnedIcon,
		},
		{
			...getPath('/admin/members'),
			label: 'Membres',
			icon: UsersIcon,
		},
		{
			...getPath('/admin/subscribes'),
			label: 'Inscriptions',
			icon: ClipboardListIcon,
		},
		{
			...getPath('/admin/plan'),
			label: 'Planification',
			icon: ChartGanttIcon,
		},
		...(isEventAdmin() ? adminOnly : []),
		{
			href: resolve('docs'),
			isActive: false,
			label: 'Aide',
			icon: CircleQuestionMarkIcon,
		},
	]
}
