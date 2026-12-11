<script lang="ts">
	import { page } from '$app/state'
	import { Avatar } from '#lib/me/index.js'
	import { MemberAbsences, MemberRole } from '#lib/member/index.js'
	import type { MemberWithComputedValues } from '#lib/server/index.js'
	import { eventPath, withSearch } from '#lib/eventPath.js'

	import type { Subscribe } from '@prisma/client'

	interface Props {
		member: MemberWithComputedValues & { subscribes?: Subscribe[] }
		/** Faux pour un membre sans fiche dans l'évènement courant. */
		linked?: boolean
	}

	let { member, linked = true }: Props = $props()
</script>

{#snippet content()}
	<Avatar
		firstName={member.firstName}
		avatarId={member.avatarId}
		avatarPlaceholder={member.avatarPlaceholder}
		class="h-8 w-8 rounded-field group-hover:scale-115 group-hover:-rotate-3 transition-transform"
	/>
	<span class="whitespace-nowrap">
		{member.firstName}
		{member.lastName}
	</span>

	<MemberRole roles={member.roles} mode="icon" />

	{#if member.subscribes}
		<MemberAbsences subscribes={member.subscribes} />
	{/if}
{/snippet}

{#if linked}
	<a
		class="menu-item pl-0 py-0 flex gap-2 items-center group"
		href={withSearch(
			eventPath('/admin/members/[memberId]', { memberId: member.id }),
			page.url.search
		)}
	>
		{@render content()}
	</a>
{:else}
	<div class="flex gap-2 items-center">
		{@render content()}
	</div>
{/if}
