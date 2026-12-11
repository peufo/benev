<script lang="ts">
	import { ArrowRightIcon } from '@lucide/svelte'
	import { page } from '$app/state'
	import { eventPath, withSearch } from '#lib/eventPath.js'
	import { plural } from '#lib/utils.js'
	import { InputOptionInParam, Placeholder, Surface } from '#lib/ui/index.js'
	import MembersTable from '../../../MembersTable.svelte'

	let { data } = $props()
</script>

<Surface
	back
	title="Choisir les membres de « {data.sourceEvent.name} »"
	subtitle={data.memberCount
		? `${plural(data.selectedCount, 'membre retenu', 'membres retenus')} sur ${data.memberCount}. Filtre la liste pour n'importer que les personnes voulues.`
		: undefined}
>
	{#snippet action()}
		{#if data.selectedCount}
			<a
				class="btn btn-primary btn-sm"
				href={withSearch(
					eventPath('/admin/members/import/event/[sourceEventId]/mapping', {
						sourceEventId: data.sourceEvent.id,
					}),
					page.url.search
				)}
			>
				Continuer avec {plural(data.selectedCount, 'membre', 'membres')}
				<ArrowRightIcon size={18} />
			</a>
		{/if}
	{/snippet}

	{#if data.memberCount}
		<MembersTable
			members={data.members}
			teams={data.sourceTeams}
			fields={data.sourceFields}
			linked={false}
		>
			{#snippet filter()}
				<InputOptionInParam
					key="isValidedByEvent"
					removeKeys={['skip', 'take']}
					options={{ true: 'Approuvés seulement' }}
				/>
			{/snippet}
		</MembersTable>
	{:else}
		<Placeholder>
			<p>Cet évènement n'a aucun membre.</p>
			<a class="link" href={eventPath('/admin/members/import')}>Choisir une autre source</a>
		</Placeholder>
	{/if}
</Surface>
