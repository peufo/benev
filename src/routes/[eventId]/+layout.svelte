<script lang="ts">
	import { resolve } from '$app/paths'
	import {
		ArchiveIcon,
		ArrowLeftIcon,
		FlaskConicalIcon,
		GlobeIcon,
		MailIcon,
		MapPinnedIcon,
		PhoneIcon,
	} from '@lucide/svelte'
	import facebookLogo from '#lib/assets/facebook.svg'
	import instagramLogo from '#lib/assets/instagram.svg'
	import { page } from '$app/state'
	import { JsonLd } from 'svelte-meta-tags'

	import { Card } from '#lib/ui/index.js'
	import { Drawer } from 'fuma'
	import { eventPath } from '#lib/eventPath.js'
	import { Header, Footer, AdminNavigation } from '#lib/layout/index.js'
	import { MemberFieldForm } from '#lib/member/index.js'
	import DrawersForm from '#lib/DrawersForm.svelte'
	import { fieldCall } from '#lib/drawerCall.svelte.js'
	import { globalEvents } from '#lib/globalEvents.js'
	import { MediaDrawer } from '#lib/material/media/index.js'
	import EventMenu from './EventMenu.svelte'
	import FooterLink from './FooterLink.svelte'
	import EventTheme from '#lib/event/theme/EventTheme.svelte'
	import { EventIcon, EventTierBadge } from '#lib/event/index.js'
	import { canAccessEvent } from '#lib/event/eventAccess.js'
	import { mapUrl } from '#lib/location/index.js'
	import { eventSchema } from '#lib/seo/index.js'

	let { data, children } = $props()

	/** Sans une seule coordonnée, le premier étage du pied de page n'aurait rien à porter. */
	let hasEventContact = $derived(
		!!(
			data.event.web ||
			data.event.facebook ||
			data.event.instagram ||
			data.event.email ||
			data.event.phone ||
			data.event.location
		)
	)

	/**
	 * Un évènement en brouillon réserve son espace aux responsables: un bénévole n'y verrait qu'une
	 * annonce. Le tunnel d'inscription fait exception pour qui a affaire ici: l'invité que désigne
	 * le cookie, avant même d'avoir un compte, et le membre déjà validé qui finit son parcours après
	 * l'adhésion, quand le cookie a été consommé. On invite son équipe pendant qu'on prépare
	 * l'évènement: le lien du mail doit mener quelque part.
	 */
	let isRegisteringWithInvitation = $derived(
		page.route.id === '/[eventId]/register' &&
			(data.invite?.eventId === data.event.id ||
				!!data.memberToClaim?.isValidedByEvent ||
				!!data.member?.isValidedByEvent ||
				// Une fiche l'attend, l'adresse reste à prouver: le tunnel est le seul endroit qui
				// puisse le lui dire, et lui refuser l'entrée le laisserait sans explication.
				!!data.emailToVerify)
	)

	let accessGranted = $derived(
		canAccessEvent(data.event, data.member, data.userIsRoot) || isRegisteringWithInvitation
	)

	// Les metas de l'évènement sont publiées par le `load` et rendues par le layout racine
	let eventUrl = $derived(`${page.url.origin}/${data.event.id}`)
	let eventImage = $derived(
		data.event.posterId ? `${page.url.origin}/media/${data.event.posterId}?size=large` : undefined
	)
</script>

<JsonLd
	schema={eventSchema({
		name: data.event.name,
		url: eventUrl,
		description: data.event.description,
		image: eventImage,
		startDate: data.event.startDate,
		endDate: data.event.endDate,
		location: data.event.location,
		web: data.event.web,
	})}
/>

<EventTheme event={data.event} />

<Header user={data.user}>
	{#snippet start()}
		<a
			href={eventPath('/me')}
			class="
				text-lg hover:bg-base-200 h-10 px-2 flex items-center gap-2 rounded-lg
				whitespace-nowrap overflow-hidden text-ellipsis min-w-0
			"
		>
			{#if data.event.logoId}
				<img
					class="inline-block h-10 mx-1"
					src="/media/{data.event.logoId}?size=medium"
					alt="logo of {data.event.name}"
				/>
			{:else if data.event.icon}
				<EventIcon icon={data.event.icon} class="inline-block w-5 mx-1" />
			{/if}
			<span class="whitespace-nowrap overflow-hidden text-ellipsis min-w-0">
				{data.event.name}
			</span>
		</a>
	{/snippet}

	{#snippet end()}
		{#if accessGranted}
			<EventMenu pages={data.pages} />
		{/if}
	{/snippet}
</Header>

<div class="flex grow items-start relative max-w-full px-1 gap-3">
	{#if data.member?.roles.includes('leader') || data.userIsRoot}
		<div class="hidden md:flex flex-col gap-2 sticky top-1 shrink-0">
			<AdminNavigation>
				<EventTierBadge event={data.event} membersValided={data.membersValided} />
			</AdminNavigation>
		</div>
	{/if}

	<main class="grow mx-auto overflow-x-clip self-stretch min-w-0">
		{#if accessGranted}
			{@render children?.()}
		{:else if data.event.state === 'draft'}
			<Card class="max-w-lg mx-auto">
				{#snippet title()}
					<h2 class="flex gap-2">
						<FlaskConicalIcon class="rotate-12 opacity-70" />

						<span>Bientôt disponible</span>
					</h2>
				{/snippet}

				<p class="mt-4">
					L'espace bénévole de l'évènement <b>{data.event.name}</b> est cours d'élaboration.
				</p>

				<div class="mt-8">
					<a href={resolve('me')} class="btn btn-sm">
						<ArrowLeftIcon />
						<span>mon profil</span>
					</a>
				</div>
			</Card>
		{:else}
			<Card class="max-w-lg mx-auto">
				{#snippet title()}
					<h2 class="flex gap-2">
						<ArchiveIcon class="opacity-70" />
						<span>Cet évènement est archivé</span>
					</h2>
				{/snippet}

				<div class="mt-8">
					<a href={resolve('me')} class="btn btn-sm">
						<ArrowLeftIcon />
						<span>mon profil</span>
					</a>
				</div>
			</Card>
		{/if}
	</main>
</div>

<Footer variant={hasEventContact ? 'event' : 'app'}>
	<!-- Marge négative égale au padding de `btn` : les liens s'alignent optiquement
	     sur le logo de la bande benevio, en dessous. -->
	<div class="-ml-3 flex flex-wrap items-center sm:-ml-4">
		<FooterLink link={data.event.web}>
			{#snippet logo()}
				{#if data.event.icon}
					<EventIcon icon={data.event.icon} class="inline-block w-5 mx-1" />
				{:else}
					<GlobeIcon />
				{/if}
			{/snippet}
		</FooterLink>

		<FooterLink link={data.event.facebook}>
			{#snippet logo()}
				<img src={facebookLogo} alt="" width="20" height="20" aria-hidden="true" />
			{/snippet}
			{#snippet children({ label })}
				{label.replace(/^facebook.com\//, '')}
			{/snippet}
		</FooterLink>
		<FooterLink link={data.event.instagram}>
			{#snippet logo()}
				<img src={instagramLogo} alt="" width="20" height="20" aria-hidden="true" />
			{/snippet}
			{#snippet children({ label })}
				{label.replace(/^instagram.com\//, '')}
			{/snippet}
		</FooterLink>

		<FooterLink link={data.event.email} protocol="mailto:" icon={MailIcon} />
		<FooterLink link={data.event.phone} protocol="tel:" icon={PhoneIcon} />

		{#if data.event.location}
			<FooterLink link={mapUrl(data.event.location)} icon={MapPinnedIcon}>
				{data.event.location.label}
			</FooterLink>
		{/if}
	</div>
</Footer>

<!-- TODO: WHY THIS IS NOT IN /[eventId]/admin ???? -->
{#if data.member?.roles.includes('leader')}
	<DrawersForm event={data.event} period={data.period || {}} tag={data.tag} />

	<Drawer
		key="form_field"
		title="{data.field?.id ? 'Modifier le' : 'Nouveau'} champ"
		class="surface-drawer"
		maxWidth="28rem"
	>
		{#snippet children({ close })}
			<MemberFieldForm
				field={data.field || {}}
				onsuccess={async (created) => {
					// Lu avant la fermeture, qui retire de l'URL la clé dont dépend `current`.
					const caller = fieldCall.current
					await close()
					if (!created) return
					// Annoncé une fois le tiroir fermé: qui navigue en réponse verrait sinon sa
					// navigation annulée par celle de la fermeture.
					globalEvents.emit('field_created', created)
					caller?.oncreated?.(created)
				}}
			/>
		{/snippet}
	</Drawer>

	<!-- Une seule médiathèque pour toute l'application: les `InputMedia` et l'éditeur riche
	     l'ouvrent par `mediaDrawer.open()`. -->
	<MediaDrawer />
{/if}
