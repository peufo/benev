<script lang="ts">
	import { TriangleAlertIcon } from '@lucide/svelte'
	import type { Member, Subscribe } from '@prisma/client'
	import { eventPath } from '#lib/eventPath.js'
	import { SubscribeCreatedBy, SubscribeMenu, SubscribeStateForm } from '#lib/subscribe/index.js'
	import { tip } from 'fuma'
	import { Avatar } from '#lib/me/index.js'

	interface Props {
		subscribes: (Subscribe & { member: Member })[]
		/** Faux hors de ses secteurs: la liste se lit, sans statut à changer ni menu. */
		canManage?: boolean
		onsuccess?: () => void
	}

	let { subscribes, canManage = true, onsuccess }: Props = $props()
</script>

<div class="flex flex-col gap-1">
	{#each subscribes as subscribe (subscribe.id)}
		<div class="flex items-center gap-1">
			{#if subscribe.isAbsent}
				<div use:tip={{ content: 'Ce membre a été absent à son créneau' }}>
					<TriangleAlertIcon class="text-warning" size={20} />
				</div>
			{/if}

			<a
				class="
					whitespace-nowrap grow flex gap-2 items-center pr-2 h-8 rounded
					hover:bg-base-200 bg-base-200/40 border border-soft
				"
				title="Voir les infos de {subscribe.member.firstName}"
				href={eventPath('/admin/members/[memberId]', { memberId: subscribe.memberId })}
			>
				<Avatar
					firstName={subscribe.member.firstName}
					avatarId={subscribe.member.avatarId}
					avatarPlaceholder={subscribe.member.avatarPlaceholder}
					class="h-8 w-8 rounded border"
				/>
				<span class="text-sm">
					{subscribe.member.firstName}
					{subscribe.member.lastName}
				</span>
			</a>

			<SubscribeCreatedBy createdBy={subscribe.createdBy} size={20} class="mr-auto w-8" />

			<SubscribeStateForm {subscribe} isLeader={canManage} {onsuccess} />

			{#if canManage}
				<SubscribeMenu {subscribe} />
			{/if}
		</div>
	{:else}
		<div class="w-full text-center opacity-60 text-sm px-2 py-4">
			<span>Pas d'inscription pour l'instant</span>
		</div>
	{/each}
</div>
