<script lang="ts">
	import { UploadIcon, SigmaIcon, UserPlusIcon } from '@lucide/svelte'
	import type { Field, Member } from '@prisma/client'
	import { onMount, tick } from 'svelte'
	import { goto } from '$app/navigation'
	import { page } from '$app/state'
	import { eventPath } from '#lib/eventPath.js'
	import { Surface } from '#lib/ui/index.js'
	import TableViewSelect from '#lib/view/TableViewSelect.svelte'
	import { Drawer, tip } from 'fuma'
	import { urlParam } from 'fuma'
	import { jsonParse } from 'fuma'
	import { MemberActions, MemberCreateSubscribeDialog } from '#lib/member/index.js'
	import MembersExport from './MembersExport.svelte'
	import MembersTable from './MembersTable.svelte'
	import MembersBadges from './MembersBadges.svelte'
	import MembersStats from './MembersStats.svelte'
	import MembersEmails from './MembersEmails.svelte'
	import { globalEvents } from '#lib/globalEvents.js'

	let { data } = $props()

	onMount(() => {
		globalEvents.on('field_created', handleFieldCreated)
		return () => {
			globalEvents.off('field_created', handleFieldCreated)
		}
	})

	// Les responsables lisent aussi cette page, mais l'import lit les membres d'un autre évènement.
	// Le root non plus: l'import a besoin d'un membre pour signer le journal et les invitations.
	const isAdmin = $derived(!!page.data.member?.roles.includes('admin'))

	let createSubscribeDialog: HTMLDialogElement = $state()!
	let selectedMember: Member | undefined = $state(undefined)

	async function handleFieldCreated(field: Field) {
		const PARAM_VISIBLE_KEY = 'members_fields_visible'
		const fieldsVisible = jsonParse<string[]>(urlParam.get(PARAM_VISIBLE_KEY), [])
		fieldsVisible.push(`field_${field.id}`)
		const url = urlParam.with({ [PARAM_VISIBLE_KEY]: JSON.stringify(fieldsVisible) }, 'form_field')
		await goto(url, { reset: false, refreshAll: true })
	}
</script>

<div class="flex gap-3 items-start">
	<Surface class="grow min-w-0">
		<MembersTable
			members={data.members}
			teams={data.teams}
			fields={data.fields}
			onCreateField={() => goto(urlParam.with({ form_field: '{}' }))}
		>
			{#snippet tools()}
				<a href={urlParam.with({ members_stats: 1 })} class="btn btn-square btn-sm xl:hidden">
					<span class="inline-flex" use:tip={{ content: 'Afficher le résumé des membres' }}
						><SigmaIcon size={18} /></span
					>
				</a>

				<TableViewSelect key="members" views={data.views} ignoredKeys={['members_stats']} />

				<MembersBadges badges={data.badges} />
				<MembersEmails />
				<MembersExport />

				{#if isAdmin}
					<a
						href={eventPath('/admin/members/import')}
						class="btn btn-square btn-sm"
						aria-label="Importer des membres"
						use:tip={{ content: 'Importer des membres' }}
					>
						<UploadIcon size={18} />
					</a>
				{/if}

				<a
					type="button"
					class="btn btn-square btn-sm btn-secondary"
					href={urlParam.with({ form_invite: '{}' })}
					data-sveltekit-reset="false"
					data-sveltekit-replacestate
					use:tip={{ content: 'Inviter des membres' }}
				>
					<UserPlusIcon size={20} />
				</a>
			{/snippet}

			{#snippet actions(member)}
				<MemberActions
					{member}
					onSubscribeDialog={async () => {
						selectedMember = member
						await tick()
						createSubscribeDialog.showModal()
					}}
				/>
			{/snippet}
		</MembersTable>
	</Surface>

	<div class="hidden xl:block surface p-2">
		<MembersStats {data} />
	</div>
</div>

{#if selectedMember}
	<MemberCreateSubscribeDialog
		bind:dialog={createSubscribeDialog}
		memberId={selectedMember.id}
		title="Nouvelle inscription pour {selectedMember.firstName}"
	/>
{/if}

<Drawer
	title="Résumé des membres"
	key="members_stats"
	class="surface-drawer xl:hidden"
	classBody="p-4 pb-10"
>
	<MembersStats {data} />
</Drawer>
