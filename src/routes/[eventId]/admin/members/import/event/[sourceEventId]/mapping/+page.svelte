<script lang="ts">
	import { untrack } from 'svelte'
	import { importSource } from '../../../importSource.svelte'
	import ImportMapping from '../../../mapping/ImportMapping.svelte'

	let { data } = $props()

	const source = importSource.get()

	// Chargée dès l'initialisation, et non au montage: la table vient du serveur et se rend en SSR.
	// Changer d'évènement ou de filtres repasse par une autre page, ce qui démonte celle-ci.
	untrack(() => source.load(data.sourceKey, data.table, data.fields))
</script>

{#if source.key === data.sourceKey && source.table}
	<ImportMapping
		sourceName={data.sourceEvent.name}
		table={source.table}
		fields={data.fields}
		firstLine={1}
		emptyMessage="Aucun membre ne correspond à ces filtres."
	/>
{/if}
