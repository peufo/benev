<script lang="ts">
	import {
		CircleCheckIcon,
		CircleUserIcon,
		FunnelXIcon,
		ShieldUserIcon,
		SigmaIcon,
		TriangleAlertIcon,
	} from '@lucide/svelte'
	import type { PageData } from './$types'
	import { InputSearch, Surface } from '#lib/ui/index.js'
	import TableViewSelect from '#lib/view/TableViewSelect.svelte'
	import { Drawer, tip } from 'fuma'
	import { Pagination } from 'fuma'
	import { Table, type TableField } from 'fuma'
	import { urlParam } from 'fuma'
	import { MemberCell } from '#lib/member/index.js'
	import SubscribesImport from './SubscribesImport.svelte'
	import SubscribesStats from './SubscribesStats.svelte'
	import {
		SubscribeCreatedBy,
		SubscribeIsAbsent,
		SubscribeMenu,
		SubscribeStateForm,
	} from '#lib/subscribe/index.js'
	import { formatRange } from '#lib/formatRange.js'
	import { eventPath } from '#lib/eventPath.js'
	import { SUBSCRIBE_STATE } from '#lib/constant/index.js'
	import { TagsList } from '#lib/tag/index.js'
	import dayjs from '#lib/dayjs.js'
	import { canManageTeam } from '#lib/pageAccess.js'

	let { data } = $props()

	type Subscribe = PageData['subscribes'][number]

	// `$derived.by` avec une annotation interne: passer le littéral à `$derived(...)` lui
	// ferait perdre son type contextuel, et les `options` des colonnes se mélangeraient.
	const fields: TableField<Subscribe>[] = $derived.by(() => {
		const columns: TableField<Subscribe>[] = [
			{
				key: 'member',
				label: 'Membre',
				cell: () => memberCell,
				locked: true,
			},
			{
				key: 'createdAt',
				label: 'Inscrit le',
				cell: () => createdAtCell,
				visible: true,
				type: 'date',
			},
			{
				key: 'teams',
				label: 'Secteur',
				type: 'multiselect',
				options: data.teams.map((t) => ({ value: t.id, label: t.name })),
				cell: () => teamCell,
				visible: true,
			},
			{
				key: 'tags',
				label: 'Étiquettes',
				type: 'multiselect',
				options: data.tags.map((t) => ({ value: t.id, label: t.name })),
				cell: () => tagsCell,
			},
			{
				key: 'period',
				label: 'Créneau',
				type: 'date',
				cell: () => periodCell,
				visible: true,
			},
			{
				key: 'createdBy',
				label: 'Inscrit·e par',
				type: 'select',
				options: {
					leader: { label: 'Inscrit·e par un responsable', icon: ShieldUserIcon },
					user: { label: 'Inscrit·e par le membre', icon: CircleUserIcon },
				},
				cell: () => createdByCell,
			},
			{
				key: 'isAbsent',
				label: 'Absent',
				type: 'select',
				options: {
					true: { label: 'Marqué comme absent', icon: TriangleAlertIcon },
					false: { label: 'Marqué comme présent', icon: CircleCheckIcon },
				},
				cell: () => isAbsentCell,
			},
			{
				key: 'isValidedByEvent',
				label: 'Membre approuvé',
				type: 'boolean',
				cell: (sub) => sub.member.isValidedByEvent,
				hint: "Un·e responsable a confirmé l'inscription du membre",
			},
			{
				key: 'hasAccount',
				label: 'Compte benevio',
				type: 'boolean',
				cell: (sub) => !!sub.member.userId,
				hint: `Le membre a lié un compte : il peut confirmer lui-même ses inscriptions.`,
			},
			{
				key: 'states',
				label: 'Statut',
				type: 'multiselect',
				options: SUBSCRIBE_STATE,
				cell: () => stateCell,
				visible: true,
			},
		]
		return columns
	})
</script>

{#snippet memberCell(subscribe: Subscribe)}
	<MemberCell member={subscribe.member} />
{/snippet}

{#snippet createdAtCell(subscribe: Subscribe)}
	<span class="whitespace-nowrap" use:tip={{ content: dayjs(subscribe.createdAt).fromNow() }}>
		{dayjs(subscribe.createdAt).format('DD.MM.YYYY HH:mm')}
	</span>
{/snippet}

{#snippet teamCell(subscribe: Subscribe)}
	<a
		href={eventPath('/admin/teams/[teamId]', { teamId: subscribe.period.teamId })}
		class="link link-hover"
	>
		{subscribe.period.team.name}
	</a>
{/snippet}

{#snippet tagsCell(subscribe: Subscribe)}
	<TagsList tags={subscribe.period.tags} />
{/snippet}

{#snippet periodCell(subscribe: Subscribe)}
	{@const duration = dayjs(subscribe.period.end).diff(subscribe.period.start, 'minutes')}
	<a
		href={eventPath(`/admin/teams/[teamId]?form_period=${subscribe.periodId}`, {
			teamId: subscribe.period.teamId,
		})}
		class="link link-hover whitespace-nowrap"
	>
		{formatRange(subscribe.period)}
		<span class="badge badge-sm">{duration} min.</span>
	</a>
{/snippet}

{#snippet createdByCell(subscribe: Subscribe)}
	<SubscribeCreatedBy createdBy={subscribe.createdBy} />
{/snippet}

{#snippet isAbsentCell(subscribe: Subscribe)}
	<SubscribeIsAbsent isAbsent={subscribe.isAbsent} />
{/snippet}

{#snippet stateCell(subscribe: Subscribe)}
	<SubscribeStateForm {subscribe} isLeader={canManageTeam(subscribe.period.teamId)} />
{/snippet}

<div class="flex gap-3 items-start">
	<Surface class="min-w-0 grow">
		<div class="flex flex-col gap-2">
			<div class="flex gap-x-2 gap-y-2 flex-wrap">
				<InputSearch />
				<div class="grow"></div>

				<a
					href={urlParam.with({ subscribes_stats: 1 })}
					class="btn btn-square btn-sm xl:hidden"
					use:tip={{ content: 'Afficher le résumé des inscriptions' }}
				>
					<SigmaIcon size={18} />
				</a>

				<a
					href={urlParam.without(...fields.map((f) => f.key), 'skip', 'take')}
					class="btn btn-square btn-sm"
					use:tip={{ content: 'Effacer les filtres' }}
				>
					<FunnelXIcon size={18} />
				</a>
				<TableViewSelect key="subscribes" views={data.views} ignoredKeys={['subscribes_stats']} />
				<SubscribesImport />
			</div>

			<Table
				key="subscribes"
				{fields}
				items={data.subscribes}
				placholder="Aucune inscription trouvée"
				class="border-hard"
			>
				{#snippet actions(subscribe)}
					{#if canManageTeam(subscribe.period.teamId)}
						<SubscribeMenu {subscribe} />
					{/if}
				{/snippet}
			</Table>

			<div class="flex justify-end">
				<Pagination />
			</div>
		</div>
	</Surface>

	<div class="surface hidden xl:block p-2">
		<SubscribesStats {data} />
	</div>
</div>

<Drawer
	title="Résumé des inscriptions"
	key="subscribes_stats"
	class="surface-drawer xl:hidden"
	classBody="p-4 pb-10"
>
	<SubscribesStats {data} />
</Drawer>
