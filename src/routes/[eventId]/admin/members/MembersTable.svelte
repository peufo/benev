<script lang="ts">
	import type { Snippet } from 'svelte'
	import type { Field } from '@prisma/client'
	import { FunnelXIcon } from '@lucide/svelte'
	import { Pagination, Table, tip, urlParam } from 'fuma'
	import { InputSearch, Badge } from '#lib/ui/index.js'
	import { MemberCell } from '#lib/member/index.js'
	import { getMembersTableFields, getSubscribedTeams } from './membersTableFields'
	import { msToHours } from './msToHours'
	import type { MemberWithComputedValue } from './getMembers.server'
	import MembersFilter from './MembersFilter.svelte'

	interface Props {
		members: MemberWithComputedValue[]
		/** Secteurs et champs de l'évènement dont viennent les membres, qui n'est pas toujours celui de la route. */
		teams: { id: string; name: string }[]
		fields: Field[]
		/** Faux quand les membres sont d'un autre évènement: leur fiche n'existe pas dans celui-ci. */
		linked?: boolean
		/** Un filtre de plus, à la suite de ceux de la table. */
		filter?: Snippet
		tools?: Snippet
		actions?: Snippet<[MemberWithComputedValue]>
		onCreateField?: () => void
	}

	let {
		members,
		teams,
		fields,
		linked = true,
		filter,
		tools,
		actions,
		onCreateField,
	}: Props = $props()

	// Les colonnes non triviales se rendent par snippet: Svelte les déclare avant le corps du
	// script, elles sont donc lisibles ici.
	const tableFields = $derived(
		getMembersTableFields(teams, fields, {
			member: memberCell,
			subscribesTeams: subscribesTeamsCell,
			subscribesCountRequest: subscribesCountRequestCell,
			subscribesHours: subscribesHoursCell,
		})
	)
</script>

{#snippet memberCell(member: MemberWithComputedValue)}
	<MemberCell {member} {linked} />
{/snippet}

{#snippet subscribesTeamsCell(member: MemberWithComputedValue)}
	{@const { accepted, request } = getSubscribedTeams(member, teams)}
	{#each accepted as name (name)}
		<Badge content={name} />
	{/each}
	{#each request as name (name)}
		<Badge content={name} class="badge-warning badge-outline" />
	{/each}
{/snippet}

{#snippet subscribesCountRequestCell(member: MemberWithComputedValue)}
	{#if member.subscribesCountRequest}
		<Badge content={member.subscribesCountRequest.toString()} class="badge-warning badge-outline" />
	{:else}
		-
	{/if}
{/snippet}

{#snippet subscribesHoursCell(member: MemberWithComputedValue)}
	{#if member.workTimeRequest}
		<div class="flex items-center">
			<span>{msToHours(member.workTime)}</span>
			<span class="opacity-80 ml-1 text-warning text-xs">
				+{msToHours(member.workTimeRequest)}
			</span>
		</div>
	{:else}
		{msToHours(member.workTime)}
	{/if}
{/snippet}

<div class="flex flex-col gap-2">
	<div class="flex gap-x-2 gap-y-2 flex-wrap">
		<InputSearch class="max-w-43.75" />
		<MembersFilter />
		{@render filter?.()}

		<div class="grow"></div>

		<a
			href={urlParam.without(...tableFields.map((f) => f.key), 'skip', 'take')}
			class="btn btn-square btn-sm"
			aria-label="Effacer les filtres"
		>
			<span class="inline-flex" use:tip={{ content: 'Effacer les filtres' }}>
				<FunnelXIcon size={18} />
			</span>
		</a>

		{@render tools?.()}
	</div>

	<Table
		key="members"
		items={members}
		fields={tableFields}
		placholder="Aucun membre trouvé"
		{onCreateField}
		{actions}
		class="border-hard"
	/>

	<div class="flex justify-end">
		<Pagination />
	</div>
</div>
