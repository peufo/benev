<script lang="ts">
	import {
		ClipboardListIcon,
		IdCardIcon,
		MapPinnedIcon,
		OctagonAlertIcon,
		SettingsIcon,
	} from '@lucide/svelte'
	import { eventPath } from '#lib/eventPath.js'
	import TeamsSubscribes from '#lib/me/TeamsSubscribes.svelte'
	import {
		MemberProfileForm,
		MemberProfileStatus,
		MemberRole,
		MemberSettingsForm,
		MemberDeleteForm,
	} from '#lib/member/index.js'
	import DownloadSubscribes from '#lib/me/DownloadSubscribes.svelte'
	import LeaderTeams from '#lib/me/LeaderTeams.svelte'
	import Section from '#lib/ui/Section.svelte'

	let { data } = $props()

	// La section des secteurs dit déjà le rôle de responsable, et mieux: la puce ne reste que pour
	// les autres rôles.
	const showRole = $derived(!data.member.leaderOf.length || data.member.roles.includes('admin'))
</script>

<div class="max-w-2xl mx-auto space-y-3 mb-20">
	<Section id="subscribes" title="Mes inscriptions" icon={ClipboardListIcon}>
		<TeamsSubscribes teams={data.memberTeams} />

		{#if data.memberTeams.length}
			<div class="flex justify-between gap-2 border-t border-soft pt-4">
				{#if data.event.selfSubscribeAllowed}
					<a href={eventPath('/teams')} class="btn btn-sm">
						<MapPinnedIcon size={20} class="opacity-70" />
						<span>Voir les secteurs</span>
					</a>
				{/if}
				<div class="ml-auto">
					<DownloadSubscribes />
				</div>
			</div>
		{/if}
	</Section>

	{#if data.member.leaderOf.length}
		<Section
			id="leader-teams"
			title="Mes secteurs"
			subtitle="Ceux dont tu es responsable"
			icon={MapPinnedIcon}
		>
			<LeaderTeams teams={data.member.leaderOf} />
		</Section>
	{/if}

	{#if data.member.event.memberFields.filter((f) => f.memberCanRead).length}
		<Section id="profile" title="Mon profil" icon={IdCardIcon}>
			<!-- `:empty` ne suffit pas: Svelte laisse des espaces entre les composants. -->
			<div class="flex flex-wrap items-center gap-2 not-has-[*]:hidden">
				{#if showRole}
					<MemberRole roles={data.member.roles} />
				{/if}
				<MemberProfileStatus member={data.member} />
			</div>
			<MemberProfileForm compact saveBar memberProfile={data.member} />
		</Section>
	{/if}

	<Section id="settings" title="Mes préférences" icon={SettingsIcon}>
		<MemberSettingsForm member={data.member} />
	</Section>

	<Section
		id="danger"
		title="Suppression des données"
		subtitle="Cette opération est irréversible"
		icon={OctagonAlertIcon}
		danger
	>
		<MemberDeleteForm memberId={data.member.id} class="w-max mt-2" />
	</Section>
</div>
