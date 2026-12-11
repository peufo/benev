# Benev.io — Agent Guide

> **Project language**: French (UI, comments, and documentation are in French).
> **Repository**: Full-stack web application for volunteer event management ("Plateforme de gestion de bénévoles").

---

## Project Overview

Benev.io helps event organizers manage volunteers:

- **Organizers**: create events, edit teams and pages, manage members, set themes, configure
  registration rules, and pay for their event tier.
- **Leaders (Responsables)**: manage team periods, validate subscriptions, view volunteer lists.
- **Volunteers (Bénévoles)**: browse events, register for time slots (periods), track their
  subscriptions, update their profile.

Server-rendered full-stack app with a rich admin interface per event.

Product intent, audiences and design system are recorded in `PRODUCT.md` and `DESIGN.md` at the
repo root. **Read them before changing anything user-facing** — `DESIGN.md` is the authority on
colour, type and spacing, not this file. `TODO.md` is the user's running task list.

---

## Technology Stack

SvelteKit v3 (**remote functions enabled**) · TypeScript v6 (strict, `verbatimModuleSyntax`) ·
Vite v8 · Svelte v5 **runes-only** · Tailwind v4 + DaisyUI v5 · Zod v4 · Prisma v6 / MySQL ·
Lucia v2 (Google OAuth) · Stripe · Nodemailer (SMTP Infomaniak) · Playwright + Vitest ·
Bun runtime, Docker image built by GitHub Actions to GHCR.

The non-obvious parts:

- **No `tailwind.config`, no PostCSS.** Tailwind is a Vite plugin (`@tailwindcss/vite`); the
  theme lives in `src/app.css`, alongside `@plugin '@tailwindcss/typography'`.
- **mdsvex** ne sert qu'à `/docs`: extension `.svx`, préprocesseur déclaré avant `vitePreprocess`.
- **Lucide (`@lucide/svelte`) is the only icon set.**
- **Font**: Barlow (400–800) via Google Fonts in `src/app.html`.
- **`fuma` v3 and `cademo` toggle between the registry and a sibling checkout** — see
  [Sibling packages](#sibling-packages-fuma-and-cademo).
- Emails are Svelte components rendered with `render()` from `svelte/server`.

### Svelte 5 and SvelteKit experimental flags

There is no `svelte.config.js`: SvelteKit 3 takes its whole configuration (adapter, mdsvex,
`extensions`, `version`) as the options of the `sveltekit()` plugin in `vite.config.ts`, which is
also where svelte-check and ESLint (through `@sveltejs/load-config`) read it. It turns on two
experimental features the codebase depends on:

- `experimental.remoteFunctions: true` — required by every `*.remote.ts` file and by fuma 3's
  input components.
- `compilerOptions.experimental.async: true` — async SSR / `await` in components.

Code is **runes-only**: `$state`, `$derived`, `$props`, `$effect`, snippets and event attributes
(`onclick`, not `on:click`). `export let` and stores-as-component-state are legacy and should not
be introduced.

---

## Project Structure

```
/
├── prisma/schema.prisma       # Database schema (MySQL)
├── src/
│   ├── app.html               # HTML template (lang="fr"), Barlow webfont
│   ├── app.d.ts               # Global App types + Lucia/PrismaJson types
│   ├── app.css                # Tailwind v4 entry + DaisyUI theme + @utility layer
│   ├── hooks.server.ts        # Auth middleware (Lucia session handling)
│   ├── routes/
│   │   ├── (home)/            # Layout group: marketing, /docs, auth, /me, /root, /terms…
│   │   ├── [eventId]/         # Event-specific pages (public + admin)
│   │   ├── api/               # Global API routes (ical, scrap-icon)
│   │   ├── lab/               # Scratch space for UI experiments
│   │   ├── media/             # Media file serving
│   │   └── sitemap.xml/
│   ├── lib/
│   │   ├── server/            # Server-only modules (auth, prisma, permissions, email, stripe…)
│   │   ├── models/            # Zod schemas (modelUserCreate, modelEventUpdate…)
│   │   ├── doc/               # Documentation produit: `engine/` le moteur, `content/` les pages
│   │   ├── ui/                # Components fuma 3 does not cover
│   │   ├── email/             # Svelte email template components
│   │   ├── event/, team/, period/, subscribe/, member/, tag/, pages/, plan/,
│   │   │   milestone/, view/, me/, layout/, checkout/, landing/, material/, location/,
│   │   │   testimonials/
│   │   ├── seo/               # Meta tags + JSON-LD schemas
│   │   ├── constant/          # EVENT_TIER quotas and other shared constants
│   │   ├── store/             # Svelte stores (eventPath, isMobile)
│   │   ├── action/, style/, types/, assets/
│   │   └── *.ts               # Shared helpers: api.ts (axios + devalue), dayjs.ts,
│   │                          #   tierQuota.ts, timezone.ts, url.ts, enhanceForm.ts…
│   └── tests/                 # Vitest unit tests
├── tests/                     # Playwright E2E tests + fixtures
├── media/                     # Uploaded media storage (local filesystem)
├── dumps/                     # SQL dumps
├── PRODUCT.md, DESIGN.md      # Product record and design system
├── TODO.md                    # User's running task list
├── .impeccable/design.json    # Machine-readable sidecar of DESIGN.md
├── Dockerfile, .github/workflows/deploy.yml
├── vite.config.ts             # SvelteKit config (adapter, mdsvex, flags), Tailwind, Vitest, fuma
└── prettier.config.cjs, eslint.config.js, playwright.config.ts, tsconfig.json
```

### Route Conventions

- `(home)` — public/marketing pages, auth, user dashboard.
  - `/`, `/events`, `/contact`, `/open-source`, `/qr`
  - Textes légaux, tous montés sur `LegalPage` de `#lib/layout` : `/terms`, `/privacy`,
    `/legal-notice`, `/sales-terms`. Leur liste vit dans `#lib/layout/legal.ts`, qui sert aussi
    le pied de page, les renvois croisés et l'identité de l'éditeur.
  - `/docs`, `/docs/[...slug]` — documentation produit, plus `/docs/[...slug].md`, `/llms.txt` et
    `/llms-full.txt` pour la lecture par les machines.
  - `/auth` — login / account creation (`#lib/me/Login.svelte`)
  - `/me/*` — personal dashboard, events, checkouts
  - `/root/*` — superuser tools (users, events, checkouts, messages, mails preview, migrate)
  - `/token/[tokenId]/*` — email-link landings (verification, password reset)
- `[eventId]` — dynamic event slug. All event pages live here:
  - `[eventId]/[pagePath]` — public CMS-like pages for the event.
  - `[eventId]/admin/*` — organizer tools: dashboard, members, subscribes, plan, settings,
    pages, quota, adhesion. `admin` itself redirects — to `dashboard` for an admin, to
    `members` for a leader, who is refused the first.
  - `[eventId]/register`, `/me`, `/teams`, `/invite` — volunteer-facing pages.
  - `[eventId]/api/*` — event-scoped REST endpoints.
- `+layout.server.ts` / `+page.server.ts` — server `load` functions.
- `+server.ts` — REST endpoints (GET, POST, PATCH, DELETE).
- `*.remote.ts` — remote functions. **This is where mutations live** (see below).

### Key Modules

| Module                      | Purpose                                                                                                                           |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `#lib/server`               | Re-exports all server-only utilities. **Must only be imported from server files.**                                                |
| `#lib/server/prisma.ts`     | Extended Prisma client with query middleware for event date syncing, soft deletes, and user/member data duplication.              |
| `#lib/server/lucia.ts`      | Lucia auth instance, Google OAuth provider.                                                                                       |
| `#lib/server/permission.ts` | Role-based guards: `member`, `leader`, `admin`, `owner`, `root`, plus `leaderOfTeam`.                                             |
| `#lib/server/member.ts`     | Member profile resolution with computed values (roles, stats).                                                                    |
| `#lib/server/stripe.ts`     | Checkout session creation and Stripe webhook handling.                                                                            |
| `#lib/server/email.ts`      | SMTP transport and email rendering/sending. Honours `EMAIL_DISABLED=true`.                                                        |
| `#lib/models`               | Zod v4 schemas, consumed by `form()` remote functions.                                                                            |
| `#lib/ui`                   | Components fuma 3 does not cover: `Surface` and `Section`, `card`, `badge`, `tabs`, `dialog`, `placeholder`, `textRich`, `input`. |
| `#lib/email`                | Svelte components for transactional emails.                                                                                       |
| `#lib/plan`                 | Drag-and-drop planning grid for team/period visualization.                                                                        |
| `#lib/pages`                | CMS page rendering, suggestions, and nested path logic.                                                                           |
| `#lib/doc`                  | La documentation produit, en deux moitiés: `engine/` rend et navigue, `content/` est ce qui se lit.                               |
| `#lib/seo`                  | `defaultMetaTags`, `errorMetaTags`, `mergeMetaTags`, JSON-LD schemas. Rendered **once** in the root layout.                       |
| `#lib/constant`             | `EVENT_TIER` — per-tier member quotas and Stripe price bindings.                                                                  |
| `#lib/log`                  | The event journal: `logMap` (one transform per `LogType`), the feed components, `LOG_FAMILIES`. See below.                        |
| `#lib/server/scheduler.ts`  | The ticker of scheduled tasks; `#lib/server/tasks/` holds the tasks and starts it. See below.                                     |
| `#lib/dayjs.ts`             | Pre-configured dayjs instance (relativeTime plugin + French locale).                                                              |

---

## Mutations: Remote Functions, not Form Actions

**There is not a single `export const actions` left in the repo.** Every mutation goes through a
SvelteKit remote function declared in a `*.remote.ts` file:

```ts
// src/lib/me/user.remote.ts
import { form, getRequestEvent } from '$app/server'
import { modelUserLogin } from '#lib/models/index.js'

export const loginUser = form(modelUserLogin, async ({ email, password }) => {
	/* … */
})
```

Consumed in a component by spreading `enhance` onto the `<form>`:

```svelte
<form {...loginUser.enhance(({ submit }) => handle(submit))}>
	<InputString field={loginUser.fields.email} label="Email" variant="block" />
	<button class="btn btn-primary" formaction={loginUser.action}>Se connecter</button>
</form>
```

Things to know when touching this layer:

- **`await submit()` returns a boolean.** `false` means validation failed and the issues are
  already rendered under the fields — do not treat it as success.
- **Errors follow one rule in three layers**, with `#lib/error.ts` as the entry point (it stays
  importable from the client):
  1. The server writes the message **in French, where it raises the error**:
     `error(403, 'Ce créneau est complet')`. That is where the context is known; there is no
     catalogue of messages. An expected refusal is always `error(4xx, '…')`, never
     `throw new Error`, which reaches the client as a 500 and loses its text (ESLint refuses it in
     `*.remote.ts`).
  2. When the client must **react** rather than just display, the error also carries a typed
     `code`: `error(401, 'Email ou mot de passe incorrect', { code: 'invalid_credentials' })`.
     `ErrorCode` lists them and types `App.Error.code`. Never compare message strings.
  3. `handleError` in `hooks.server.ts` and `hooks.client.ts` catches the rest: a bare
     `error(403)` (whose message SvelteKit sets to `Error: 403`), the framework's own errors (an
     unknown route), invalid remote arguments, and unexpected exceptions, which it logs and
     answers with « Une erreur est survenue », so no internal text (Prisma's) reaches the client.
- **Read an error with `errorMessage(err, fallback)` and `errorCode(err)`**, never by hand.
  Thrown errors are `HttpError`, which does _not_ extend `Error`: `err instanceof Error` is false
  and `String(err)` yields JSON. `errorMessage` returns the component's `fallback` for a 5xx or a
  network failure, since the component knows which gesture failed. `enhanceForm` already does it.
- **Every control of a `form()` comes from `fields.x.as(...)`**, a hidden input as much as a text
  field. SvelteKit suffixes each name with the id of its remote function (`state/<id>`) and refuses
  a submission carrying any other key (`form_field_unbound`). A hidden value is
  `<input {...remoteForm.fields.x.as('hidden', value)} />`: `value` may be neither `null` nor
  `undefined`, and its type picks the coercion (a number submits as a number, a boolean as
  `on`/`off`). A button that carries a value is `as('submit', value)`. A bespoke input that writes
  a hidden field takes the `RemoteFormField` as a prop: `InputMedia`, `InputLocation`,
  `InputOptions`, `InputTextRich`. E2E selectors therefore match a prefix: `input[name^="x/"]`.
- **One remote function per `<form>` as soon as one of them has a field**, whose key would be
  foreign to the other. An action without fields (delete, regenerate) gets its own empty
  `<form id=…>`, and its button points at it with `form=` and `formaction=` (`MediaDrawer`,
  `AvatarForm`, `TableViewSelect`). Field-less functions can still share a form: SvelteKit runs
  the one whose `action` matches the pressed button's `formaction` (`TermsAcceptDialog`,
  `InviteMismatch`). The **first submit button in DOM order** is what the Enter key triggers.
- `form.pending` (a counter) and `form.fields.x.value()` / `.set()` are available for loading
  states and cross-form value carry-over.

`fuma/server` still provides read-side helpers — `parseQuery`,
`ensureFieldsWithFilterAreVisibles` — used in `load` functions. Those stay.

### L'état d'un formulaire vit dans son module

A `form()` is a **module singleton**. Its input state is born when the page loads and lives as long
as the tab. `field.as(type, value)` renders `get_value() ?? value` — for `value`, for `checked`, for
everything: **the argument passed to `as()` is only consulted while the field has never been
written**. One keystroke, one click on a checkbox, one `fields.x.set()` fills that state, and the
initial value stops mattering — remounted or not. Only three things write to it: user input,
`fields.x.set()`, and the native `reset` event, which re-reads the whole `FormData`.

Four rules, no exceptions to weigh:

1. **One instance per edited record.** Any form that carries input and can be shown for more than
   one record — or more than once at a time — derives its instance:

   ```ts
   const uid = $props.id()
   const remoteForm = $derived(team.id ? updateTeam.for(team.id) : createTeam.for(uid))
   ```

   `for(key)` reference-counts its holders in an `$effect.pre`; the instance is discarded when the
   last one goes. Inside a `$derived`, the effect belongs to the derived, so the count follows both
   a change of key and the component's destruction. `$props.id()` keys a creation: one id per
   mount, a clean slate every time the drawer opens.

2. **`reset` for a form that stays mounted and serves again.** `enhanceForm({ reset: true })`, or an
   explicit `fields.set(...)` when local state has to be cleared in the same gesture (`InviteForm`).

3. **`{#key}` only re-seeds local state** — a rich editor, a crop, an `InputSelect`'s selection. It
   never touches a remote field: the fresh `<input>` reads the same module state as the old one.

4. **`fields.x.set()` pilots a field from inside its form** — the coupled checkboxes of
   `MemberFieldForm`, the link normalisation of `SectionEssentiel`, `Login` carrying a value from
   one form to the next. Never as a lifecycle reset.

A hidden field escapes all of this: `as('hidden', value)` renders `value` as given, never the
module state. A form carrying only hidden fields (`deletePeriod`, `deleteTag`, `deletePage`)
therefore keeps the base instance, unless several are alive at once, which throws
`A form object can only be attached to a single <form> element`.

Three consequences of `for()` to know:

- It **injects `id: key`** into the submitted data when the form does not already carry an `id`
  field, so an update keyed on its record needs no hidden `id`. Every schema here is a stripping
  `z.object()`, so the extra key is discarded — including
  `updateMemberProfile`, which is `form('unchecked')` but re-parses through a `z.object()`. Inert,
  as long as no schema grows an `id` field meaning something else.
- An instance's `action` carries the key. **Every `formaction=` must come from the same instance**,
  or the button submits to the base one.
- `team.id ? updateTeam.for(…) : createTeam.for(…)` exposes only the fields both schemas share. A
  field that only one of them declares is read on that instance, derived on its own (`notify` and
  `redirectTo` in `PeriodForm`, `conditions` in `TeamForm`).

---

## The Journal

Every mutation worth an organizer's attention writes a `Log` row. The rule of the module is that
**a call site passes the entity it just wrote, never a set of foreign keys**: one transform per
`LogType` in `#lib/log/logMap.ts` derives both the relation columns and the payload.

```ts
await createLog('subscribe_state', { subscribe, before: _subscribe.state, actor: author })
```

`satisfies { [T in LogType]: (input: never) => LogOutput<unknown> }` makes the table exhaustive, and
`logComponents` in `Log.svelte` does the same for rendering — **adding a value to the enum does not
compile until it can be both written and read**. `LogInput<T>` / `LogData<T>` derive from the table,
so a type is declared once.

Three rules govern what goes into `data`:

- **Displayed names are frozen in the payload**, never joined. The feed renders with no `include`
  at all, and stays true after the member, team or period it cites is gone. The FK columns exist
  only for filtering and links, and are `SET NULL` for exactly that reason.
- **A `*_update` carries only the keys that changed**, taken from a projection in `logProject.ts`.
  The projection _is_ the whitelist — what it does not return never reaches the database. It also
  returns primitives only, so a `Date` cannot cross the JSON column and make the derived type lie.
- **Free-form member profile fields are diffed like the rest**, through `projectProfile`, which
  indexes them by field **name** rather than by id — a cuid does not read in a diff, and the name
  frozen in the payload survives the field's renaming. They are defined per event and can hold
  anything (diet, health): the feed that renders them is reserved to leaders and above, who
  already read those same values on a member's page.

`createLog` never throws — a journal that falls must not take down what it journalises.

What is deliberately _not_ logged: searches, reorderings, personal table views, media, tags,
milestones, a member's own notification preferences, and **`duplicatePeriod`**. `movePeriod` and
`updatePeriod`, which the planning grid calls on every drag release, only write a `period_update`
when the change reaches volunteers already notified: team out of `draft` and at least one
`accepted` or `request` subscribe on the period (`settlePeriodUpdate` in `#lib/server/period.ts`,
which also sends the « ton créneau a changé » email when the schedule moved). A draft being
built stays silent.

The organizer reads it in the Journal section of `/[eventId]/admin/dashboard` and in the Journal
section of a member's page. Both routes sit under the leader guard of `/[eventId]/admin`, and
`loadPreviousEventLogs` asks for no more than that; only the note **form** stays with the admins.
`/root/logs` shows the same feed across events. `email_sent` is excluded from the event feed —
one line per notification sent would bury everything — while `email_failed` is exactly what an
organizer needs to see.

## Scheduled tasks

One Bun process serves each environment, so scheduled work is an in-process ticker, not a cron
nor a job table: `createScheduler()` in `#lib/server/scheduler.ts`, started from
`hooks.server.ts` and stopped on `sveltekit:shutdown` **before** the email queue drains. The task
list and the prisma-backed store live in `#lib/server/tasks/index.ts`, which is **imported by its
path, never through the `#lib/server` barrel** (it runs at module evaluation, and the barrel is
in an import cycle).

The rule of the module: **a task receives a window `(since, until]`, never "now"**. `since` is the
cursor of its last successful run, persisted in `TaskRun`, and `until` becomes the next cursor. A
scheduled date therefore applies **once**, when its instant passes; a restart replays what it
missed; a date already in the past when it is written never fires; and a default value in the
past cannot undo what an organizer just did by hand. A failed run keeps the old cursor, so tasks
must be idempotent on their window: `teamSchedule` writes with
`updateMany({ where: { id, state: <expected> } })` and only journals when a row moved. With no
cursor yet, the window is empty: the first run sets the marker without replaying history.

`SCHEDULER_DISABLED=true` (set by `playwright.config.ts`) stops the ticker; `/root/tasks` shows
each task's last run and runs it on demand, which is how the E2E suite triggers one. The pure
part of a task lives outside `#lib/server` so it can be unit-tested: `#lib/team/teamSchedule.ts`
plans the closings the task then applies (only `published` → `validated`; opening stays a
manual gesture).

`periodReminder` sends one reminder per accepted subscribe, `Event.reminderHours` before its
period starts (`0` turns it off, `#lib/period/periodReminder.ts` plans it). A replayed window
must not send twice, so `Subscribe.remindedAt` is written **before** the email, with
`updateMany({ where: { id, remindedAt: null } })`. `settlePeriodUpdate` clears it when a period's
start moves, and the new instant fires if it is still ahead.

`eventArchive` is the one task that reads a **state** rather than a date crossed in its window:
a published event, ended (or undated) and with no authored log for `ARCHIVE_IDLE_DAYS`, gets an
email to its owner and `archiveNoticeAt`; `ARCHIVE_GRACE_DAYS` later it is archived, unless
« Garder ouvert » (`keepEventOpen`, which sets `archiveKeptAt`) or a manual state change cleared
the notice first. The notice is what makes reading a state safe: nothing is archived without one,
old events included. Its pure part is `#lib/event/eventArchive.ts`.

## La documentation

`/docs` sert la documentation produit, écrite en markdown dans `src/lib/doc/content/` et rendue par
**mdsvex** (extension `.svx`, pas `.md`: `svelte-check` lit la liste `extensions` passée à
`sveltekit()` dans `vite.config.ts`, et `.md` y ferait entrer `AGENTS.md` et ses voisins).

**Elle n'est pas technique, et elle n'a que deux niveaux: la page et le chapitre.** Le lecteur est
celui de `PRODUCT.md` — bénévole lui-même, pressé. Pas de groupes de pages, pas de page pour un
réglage: une poignée de pages larges, dont les chapitres se structurent en interne avec des `###`.
Une valeur de contrat qui n'aide pas à décider (une durée de jeton, une limite d'envois) n'a rien à
y faire.

`#lib/doc` se lit en deux moitiés, et **la dépendance ne va que dans un sens**:

- **`engine/`** rend, découpe, convertit et navigue. Il ignore ce qu'il sert. `DocNav.svelte` en
  fait partie: un composant n'est pas du contenu parce qu'il est un composant.
- **`content/`** est ce qui se lit — les pages `.svx`, l'ordre dans lequel elles se suivent, et les
  composants qu'elles emploient (`WhoCanDoWhat`, `RolesGlossary`) avec les données derrière eux.
  Rien n'y importe le moteur, et `content/index.ts` en est la seule porte.

Un seul module du moteur connaît le contenu: **`engine/registry.server.ts`**, qui lit l'arbre, les
sources et les jumeaux markdown, et n'en expose que trois formes: `DocPage` l'identité, de quoi
nommer une page et l'atteindre — c'est tout ce que reçoivent la navigation et les voisins;
`DocSummary`, ce qu'il faut pour annoncer une page sans la servir — l'index et `llms.txt`; et `Doc`,
la page entière, source comprise. C'est pour cela que `docToMarkdown()` prend les jumeaux en
argument plutôt que de les lire: la conversion n'a pas à savoir quels composants existent, seulement
comment les remplacer.

**Le temps de lecture se mesure sur le markdown converti**, jamais sur la source. C'est la seule
forme où les jumeaux ont pris la place de leurs composants: comptée sur la source, la page des rôles
perdrait les dix-sept lignes du tableau des droits, réduites à une balise de vingt caractères.

**Une page est du markdown nu.** Le découpage en chapitres appartient au rendu, pas au fichier:

```markdown
---
title: Ouvrir les inscriptions
description: Publier, l'adhésion, les conditions d'accès
---

## Publier ton évènement

Ton évènement est dans l'un de trois états.

## Ce que tu demandes à l'adhésion {#adhesion}

### Tes propres questions

Un titre de troisième niveau structure un chapitre long, sans entrer au sommaire.
```

`engine/rehypeDocSections.js`, greffon rehype déclaré dans `vite.config.ts`, enveloppe chaque
`##` et ce qui le suit dans une `<section class="surface …">` — le rendu de `Section` de `#lib/ui`,
dépouillé de ce dont une documentation n'a pas l'usage (icône, sous-titre, action). Ce qui précède
le premier titre devient un chapeau, hors carte.

Cinq règles, et elles ne se devinent pas:

1. **Les balises de premier niveau restent à la racine.** Le greffon laisse `<script>`, `<style>` et
   `<svelte:*>` où il les trouve: mdsvex les remonte en tête du composant _après_ lui
   (`extract_parts`), et enfermées dans une `<section>` elles deviendraient du HTML mort. C'est ce
   qui permet à une page d'importer `WhoCanDoWhat` et de s'en servir au milieu d'un chapitre.
2. **L'ancre d'un chapitre est dérivée de son titre** par `slugify()`, sauf si le titre en fige une
   avec `{#id}`. Une ancre visée d'une autre page mérite d'être figée: sans cela, reformuler le
   titre casse le lien. `slug.js` et `rehypeDocSections.js` sont typés en JSDoc, `checkJs` les
   passe au crible.
3. **Seul un `##` reçoit une ancre**, et lui seul entre au sommaire. Un `{#id}` posé sur un `###`
   traverserait le greffon intact et Svelte y lirait l'ouverture d'un bloc: la page ne compile plus.
   Tout lien interne vise donc un `##`.
4. **`content/tree.ts` ne porte que l'ordre de lecture** — celui de la navigation, des boutons
   précédent/suivant, et du rang que l'index affiche sur chaque carte. Titre et description viennent
   du frontmatter, pour qu'ils ne puissent pas diverger du contenu. **La description est un
   fragment, pas une phrase**: elle tient sur une carte de l'index, sous le titre de la page, et
   dans les métadonnées — un test la plafonne à dix mots et lui refuse le point final. Une entrée du
   registre sans fichier lève une erreur au démarrage plutôt que de laisser un lien mort. Le slug
   d'une page est son chemin sous `content/`, et lui n'est jamais dérivé: le renommer casse les
   liens.
5. **Tout composant employé dans une page a un jumeau markdown** dans `content/markdownParts.ts`,
   dérivé des mêmes données que son rendu Svelte (`WhoCanDoWhat` et `RolesGlossary` lisent tous deux
   `content/permissions.ts` et `#lib/member/roles.ts`). Un test unitaire croise le registre avec les
   composants réellement employés: sans jumeau, le markdown servi perdrait ce morceau en silence.
   Le jumeau reçoit les attributs **littéraux** de la balise (`id="planif"`), jamais une
   expression `{…}`, qui n'a de valeur qu'à l'exécution.

Une démo filmée s'insère dans un chapitre par `<DemoVideo id="<id>" title="…" />`, après le
paragraphe qu'elle illustre, une au plus par chapitre. Son jumeau en fait un lien vers le MP4.
L'id doit déjà figurer dans `src/lib/landing/videos.json`: une vidéo se publie avant d'être citée.

La même page est servie en markdown pur sur `/docs/<slug>.md`, indexée par `/llms.txt` et
concaténée dans `/llms-full.txt` — c'est cette surface que lisent les agents. La source en étant
déjà, `docToMarkdown()` se contente de retirer le frontmatter et les blocs `<script>`, de poser le
titre en `#`, d'ôter les `{#id}` et de substituer les jumeaux.

`engine/parse.ts` relit les mêmes `##` pour bâtir le sommaire, avec le `createSlugger()` du greffon: les
deux parcourent le document dans le même ordre et tombent donc sur les mêmes ancres, doublons
compris. Il courbe l'apostrophe du libellé, que smartypants a courbée dans le titre rendu.

`content/sources.server.ts` lit les sources brutes une fois à l'import et n'existe qu'au serveur;
le navigateur ne reçoit que la page compilée, par le glob paresseux de `content/pages.ts`. Les deux
indexent par slug — le chemin sous `content/`, sans extension — pour que le moteur n'ait jamais de
chemin de fichier à construire.

## Sibling packages: fuma and cademo

Two dependencies are developed alongside benev, in sibling checkouts: **fuma** (`../fuma`, the UI
kit) and **cademo** (`../cademo`, the demo videos). Each has **two ways to be consumed**, toggled by
the same pair of scripts, both backed by `scripts/use-package.ts`:

```bash
bun run fuma:local     # symlinks ../fuma: `bun run package:watch` there is seen here live
bun run fuma:npm       # back to the registry, the state that may be committed
bun run cademo:local   # builds ../cademo, packs it, installs the archive
bun run cademo:npm
```

The local mode is never `file:../<pkg>`: bun **copies** the checkout at install time, its
`node_modules` included (verified on bun 1.2.22), which gives neither live edits nor a clean
install. Each package declares one of two ways instead:

- **fuma is linked** (`bun link` there, `link:fuma` here). `node_modules/fuma` is a symlink, so
  `bun run package:watch` in `../fuma` reaches benev's dev server with no reinstall. Its
  dependencies resolve from `../fuma/node_modules`; `resolve.dedupe` in `vite.config.ts` brings
  kit, svelte and zod back to benev's copies.
- **cademo is packed**: the local mode installs `../cademo/.pack/cademo.tgz`, the archive
  `npm publish` would upload. A link would load cademo's own playwright, which does not recognise
  the objects of benev's. An edit there takes another `bun run cademo:local`.

`<pkg>:npm` removes the package before adding it back: otherwise bun keeps the symlink in place
when the published version matches the checkout's.

The committed state is the registry, because CI and the Docker build resolve dependencies with no
sibling checkout in reach. A step at the head of both CI jobs rejects any `file:`, `link:` or
relative range in `package.json` before `bun install` runs, because the raw resolution error does
not point at its cause. Publishing from the checkout (`npm publish`) is what makes a fix available
to `bun run <pkg>:npm`, and therefore to `dev.benev.io`.

## Fuma

`vite.config.ts` is written to hold for both modes and needs no switching:

- `server.fs.allow` — serve files from outside the project root (`media` and `../fuma`). Inert
  when the directory is absent.
- `optimizeDeps.exclude: ['fuma']` — no pre-bundling, so a rebuilt `dist/` behind the link is
  seen without clearing Vite's cache.
- `optimizeDeps.include: ['litepicker']` — the consequence of that exclusion. `litepicker` is a
  CommonJS dependency of fuma's `RangePicker`, imported nowhere in `src/`; without an explicit
  include the dev server serves raw CJS. It stays declared in `package.json` for that reason.
- `resolve.dedupe: ['@sveltejs/kit', 'svelte', 'zod']` — under the link, fuma's imports resolve
  from `../fuma/node_modules`, and even from the registry it ships a nested `zod`. Without
  dedupe, `fuma/server` throws a `redirect()` built by _its_ copy of kit, benev's copy does not
  recognise it, and the redirect surfaces as a 500; for zod it is the global `z.config()` that is per-copy, leaving fuma's schemas in English.
- `@source '../node_modules/fuma/dist'` in `app.css` — one path that resolves in both modes, since
  both put a real `dist/` there. It carries the same 47 components as `src/lib/`, so Tailwind finds
  the same classes: switching modes produces a byte-identical stylesheet.

There is one import surface:

- **`from 'fuma'`** — components, actions, client helpers (`InputString`, `InputSelect`, `Table`,
  `Dialog`, `Drawer`, `Popover`, `tip`, `urlParam`, `parseOptions`…).
- **`from 'fuma/server'`** — read-side helpers for `load` functions: `parseQuery`,
  `ensureFieldsWithFilterAreVisibles`.

What fuma 3 does not cover lives in `#lib/ui` and belongs to benev — `Card`, `Placeholder`,
`Badge`, `Tabs`, `Dialog`, `InputTextRich` and the tiptap toolbar, `SelectorList`, `InputImage`,
`InputSearch`. The dependency runs one way, from benev to the package.

Field labels come from fuma, which renders them as `fieldset.fieldset > label.label`. A bespoke
control that has to sit next to a fuma input reproduces that markup by hand — see the "Type de
page" field of `PageForm.svelte`. There is no `FormControl` wrapper any more, and `form-control` /
`label-text` are daisyUI 4 classes that do nothing in daisyUI 5.

### `InputSelect` / `InputMultiSelect` take one of three sources

Both take a single `items` prop. Pick the source by where the filtering belongs — never wrap one
form to look like another:

- **A remote query**, `RemoteQueryFunction<{ search: string }, Item[]>` — the default when the list
  lives in the database. Write a `query()` next to the domain's other remote functions:
  `searchMembers` in `#lib/member/member.remote.ts`, `searchTeams` in `#lib/team/team.remote.ts`.
  To fix an extra argument, wrap it at the call site rather than widening the query — see
  `InputFieldSelect.svelte` on the badges page:

  ```ts
  const searchItems = ({ search }: { search: string }) =>
  	searchMemberFields({ search, types: typesAccepted })
  ```

- **A function returning a promise**, for a search that must stay in the browser — Photon
  geocoding in `#lib/location/InputLocation.svelte` (mocked in E2E). fuma tempers the keystrokes,
  drops out-of-order responses and renders loading then error; do not re-implement any of that.

- **A plain array**, when the data is already loaded — the secteurs of `PlanHeader.svelte`, an
  enum passed through `parseOptions`. fuma filters it locally on `getLabel`, or on `filter` if the
  match has to span several fields.

`value` holds the item, never its submitted value: pass `items.find(…)` on the way in and read
`option.value` in `onSelect`. `getValue` defaults to `item.id` then `item.value`, so options built
by `parseOptions` need no `getValue` at all. The search box appears on its own above 7 entries;
`searchable` forces it either way.

**A parent that repilots `value` after a user selection must bind it.** Passed as a plain prop,
a `$bindable` stops following the parent as soon as the component has written to it — the display
then sticks to the user's last choice while the model moves on. `bind:value` takes the setter path
and has no such problem (`SubscribeInviteForm.svelte`, which clears the field after each
successful subscription). Where binding is impossible because the model holds a string rather than
the item, wrap the input in `{#key}` on whatever invalidates the selection — the operator select of
`MemberConditions.svelte`, keyed on the field id, and the `{#key period}` of `PeriodForm.svelte`.

### Fixing fuma

Gaps found while using it are fixed upstream in `../fuma`, then `bun run package` there. Bump the
version in the same change. Most bugs found so far only appeared during **server rendering**
(context set in an `$effect`, `null` reaching a zod `.default()`) — a component that works in the
browser is not proof.

---

## Build and Development Commands

Use **Bun** (lockfile is `bun.lock`).

> ⚠️ Always write `bun run <script>`. Bare `bun build`, `bun test` and `bun check` hit Bun's own
> builtins, not the package.json scripts.

```bash
bun install               # postinstall runs `prisma generate`
bun run dev               # Vite dev server, host enabled
bun run build
bun run preview

# Prisma
bun run generate          # Generate Prisma client
bun run migrate           # Migrations, dev mode
bun run migrate:deploy    # Migrations, production
bun run studio

# Codegen
bun run timezones         # Regenerate src/lib/timezone.data.ts from the runtime's IANA database

# Testing
bun run test:unit         # Vitest, single run (node environment)
bun run vitest            # Vitest, watch mode
bun run test:e2e          # Playwright
bun run test              # test:unit then test:e2e
bun run test:ui           # Playwright UI mode
bun run test-gen          # Playwright codegen against localhost:5173

# Linting, formatting, type-checking
bun run check             # svelte-kit sync + svelte-check --fail-on-warnings + lint
bun run check:watch
bun run lint              # prettier --check . && eslint .
bun run format            # prettier --write .

bun start                 # Production: prestart runs `prisma migrate deploy`, then serves ./build
bun run dev:stripe        # Forward Stripe webhooks to localhost:5173/me/checkouts/validation
```

- `bun run check` runs `svelte-kit sync` first: without it, `$env/dynamic` keys are untyped and
  `svelte-check` fails.
- `bun run check` is expected to report **0 errors and 0 warnings**. It runs with
  `--fail-on-warnings`; there is no baseline to compare against.

---

## Environment Variables

Copy `.env.example` to `.env` and fill in:

```bash
ROOT_USER="admin@example.com"              # Root user email (full access)
DATABASE_URL="mysql://user:pass@host:3306/db"
MEDIA_DIR="./media"                        # Local media storage path
ORIGIN="https://benev.io"                  # Origin every absolute link is built from
BODY_SIZE_LIMIT=0                          # Disable body size limit for uploads

# EMAIL
SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS

# AUTHENTICATION
GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET

# MONETISATION
PRIVATE_STRIPE_KEY, PRIVATE_STRIPE_WEBHOOK_KEY, STRIPE_KEY,
PRICE_STANDARD, PRICE_PREMIUM, PRICE_STANDARD_TO_PREMIUM
```

`EMAIL_DISABLED="true"` is **not** in `.env.example`: it is set by `playwright.config.ts` and by
CI to log emails instead of sending them.

Every variable is declared in `src/env.ts`, with a zod schema. Those marked `public: true` reach the
browser through `$app/env/public`; the others are server-only (`$app/env/private`). Outside the
build, an empty or missing value **stops the boot** rather than silently sending everyone to the
wrong domain.

`ORIGIN` is the single declaration of the served origin: email links, the badges' QR code, the
Google OAuth redirect URI and the YouTube embeds all read it, on the client as well as the server,
hence `public: true`. It belongs to the app alone: adapter-node does not read it. The CSRF check
compares a form's `Origin` with the origin adapter-node rebuilds from the `Host` header, in `https`
unless `PROTOCOL_HEADER` names another source, from the headers Dokploy's proxy forwards.
`paths.origin` stays unset on purpose: it would freeze one origin into an image built once per
environment. A local `bun start` over plain http fails that check; `bun run preview` does not.

---

## Code Style Guidelines

- **Formatter**: Prettier v3 with `prettier-plugin-svelte` (`prettier.config.cjs`) — tabs, single
  quotes, **no semicolons**, `trailingComma: 'es5'`, print width 100.
- **Linter**: ESLint v10 flat config (`eslint.config.js`) with `typescript-eslint`,
  `eslint-plugin-svelte`, `eslint-config-prettier`.
- **Imports**: `verbatimModuleSyntax: true`. Always use `import type` for type-only imports.
- **Language**: UI text and most comments are in **French**. Comments explain _why_, not _what_.
- **A comment says only what the code does not.** First ask whether the code can say it: a
  better name, an extracted function, a narrower type, a named constant. What is left is the
  comment's job: _why_ (a constraint, a trap, the obvious alternative and why it fails), or a
  synthesis of a _how_ the reader would otherwise rebuild from several places. A comment that
  paraphrases the next line, restates a name or a value, or tells the circumstances the code was
  written in is noise: delete it. Length follows the same rule: one line that carries the reason
  beats a paragraph around it.
- **No changelog comments.** A comment must still be true and useful a year from now. Never write
  what a change replaced, what used to be there, or what is deprecated (`// remplace l'ancien X`,
  `/** Remplacent les évènements de la version Svelte 4 */`, `// le jeton Y n'a plus cours`). That
  belongs in the commit message and the report, not in the source. Keep only comments that explain
  a non-obvious constraint the reader would otherwise trip on.

### Naming and Patterns

- Server-only files that must not run in the browser live in `#lib/server/` or are named
  `*.server.ts`.
- Validation schemas live in `#lib/models/` and are named `modelUserCreate`, `modelEventUpdate`…
- Mutations live in `*.remote.ts` next to the feature they serve.
- API routes (`+server.ts`) return JSON. Client-side consumption in `#lib/api.ts` uses `axios` +
  `devalue`.
- fuma components import from `'fuma'`; read-side server helpers from `'fuma/server'`; benev's own
  components from `'#lib/ui/index.js'`.
- **`#lib`, not `$lib`**: a Node subpath import declared in `package.json` (`imports`), so every
  specifier carries its extension: `#lib/dayjs.js` for `dayjs.ts`, `#lib/ui/index.js` for a
  folder, `#lib/plan/TeamRow.svelte` as is.
- **Icons**: always `@lucide/svelte`, with the `Icon` suffix — `import { CheckIcon, UploadIcon }
from '@lucide/svelte'`, used as `<UploadIcon size={20} class="opacity-70" />`. Lucide strokes
  its icons: colour them with `text-*`, never `fill-*`, which renders them invisible.

---

## Styling and Design System

- **The DaisyUI theme in `src/app.css` is the only source of colour.** No hex in components, no
  raw Tailwind palette (`slate`, `red`…), no config file. A colour that doesn't exist gets added
  to the `@plugin 'daisyui/theme'` block.
- A **single theme** is declared — `light`, rendered by default. There is no dark theme.
- Tokens: `primary` `#2663eb` (frank blue, carries action), `secondary` `#11b981` (green — the
  brand colour, the dot in the logo; **2.54:1, never as text**), `accent` `#e69214` (orange,
  reserved for the planning time-marker; **2.47:1, never as text**), `neutral` `#2b3440`,
  `base-100/200/300` `#ffffff`/`#f2f2f2`/`#e5e6e6`, `base-content` `#1f2937`. `info` / `success` /
  `warning` / `error` are inherited from DaisyUI v5.
- Custom `@utility` rules in `app.css`: `border-soft` / `border-hard` (borders derived from
  `base-content`), `bg-accent-soft` / `bg-accent-softer`. Component classes: `.surface` /
  `.surface-drawer`, `.menu-item`, `.title` / `.title-md` / `.title-sm`.
- Form fields use `variant="block"` and need an explicit full width — DaisyUI's `.input` caps at
  `20rem`.
- **Read `DESIGN.md` before any UI change.** It carries the named rules, the measured contrast
  ratios, and the do/don't list. `PRODUCT.md` carries the audiences and the tone.

---

## Testing Instructions

### Unit Tests (Vitest)

- Config: the `test` block in `vite.config.ts`; environment `node`.
- Test files: `src/**/*.{test,spec}.{js,ts}`, living in `src/tests/`.
- `tippy.js` is force-inlined: the email SSR path pulls editor extensions that import CSS, which
  Node's ESM loader refuses.

### E2E Tests (Playwright)

- Config: `playwright.config.ts`; test directory `tests/`.
- The config builds and previews the app on port 4173 with `EMAIL_DISABLED=true` before running.
- Fixtures: `tests/seed.ts`, `tests/hydrated.ts`, `tests/event.ts`, `tests/user.ts`,
  `tests/photon.ts`, `tests/sharedPage.ts`. Chaque test bâtit son monde avec des CUID uniques.
- Un `describe.serial` dont les étapes partagent une session déclare sa page par
  `const page = sharedPage()`, qui l'ouvre et la ferme autour du bloc. `tests/event.ts` ne porte
  que la création de l'évènement: ce qu'un test vérifie s'écrit dans son propre fichier.
- `--workers=1` est la seule mesure qui vaille: c'est ce que fait la CI, et la parallélisation
  locale masque les régressions de durée en ajoutant ses propres échecs.

**Ce qui se sème et ce qui se clique.** `tests/seed.ts` écrit en base, sur le `PrismaClient` brut,
tout ce qui n'est qu'un préalable: comptes (`seedUser`), sessions (`signIn`, qui pose le cookie
`auth_session` sans passer par le formulaire), membres, secteurs, créneaux, champs de profil. Ce
client n'est **pas** celui, étendu, de `#lib/server/prisma.ts`: la recopie des coordonnées du
`User` sur ses `Member` et la synchronisation des dates de l'évènement n'ont pas lieu, et ce qui
en dépend est posé à la main. **L'évènement, lui, se crée toujours par l'interface**
(`useEvent().create`): c'est la seule entité à contenu dérivé (pages par défaut, modèles d'e-mail,
thème). `useUser().register()` ne sert plus qu'aux tests qui portent sur l'inscription elle-même.

Un geste qui n'est le sujet d'aucune assertion se sème. Un geste qui écrit une ligne de journal
qu'on va lire, ou dont l'aller-retour est le contrat du test, se clique.

**Attendre l'hydratation, jamais la deviner.** Le layout racine pose
`document.documentElement.dataset.hydrated` dans un `$effect`, et `gotoHydrated(page, url)` /
`awaitHydrated(page)` de `tests/hydrated.ts` l'attendent. Avant ce marqueur, un clic ne déclenche
rien et une saisie est écrasée par le premier rendu client. Tout `goto` et tout `reload` passe par
là; aucun geste ne se rejoue dans un `expect(...).toPass()` pour attendre que la page réponde.

### CI and Deployment

`.github/workflows/deploy.yml` runs on push to `main` **and to `dev`**: spins up MySQL 8, runs
`bunx prisma migrate deploy`, then `bun run check`, `bun run test:unit`, and `bun run test:e2e`
(Chromium only). Playwright reports are uploaded on failure. The Docker build job (`oven/bun:latest`,
pushed to `ghcr.io`) only runs if that job passes.

Two environments, both on Dokploy, distinguished only by the branch that was pushed:

| Branch | Image tag                  | Domain         | Webhook secret        |
| ------ | -------------------------- | -------------- | --------------------- |
| `main` | `ghcr.io/peufo/benev:main` | `benev.io`     | `DEPLOY_HOOK_URL`     |
| `dev`  | `ghcr.io/peufo/benev:dev`  | `dev.benev.io` | `DEPLOY_HOOK_URL_DEV` |

The tags come from `docker/metadata-action`'s defaults (`type=ref,event=branch`) — nothing declares
them. There is no `:latest`: `flavor.latest=auto` only emits it for a **git tag** push, never for a
branch. A Dokploy application must therefore pull its branch tag by name.

Each Dokploy application exposes its own webhook URL under its _Deployments_ tab; that URL is what
goes into the matching GitHub secret. The two environments share nothing — separate database,
separate domain, separate media volume.

Every key in `.env.example` must be set in CI, even with dummy values: `svelte-kit sync` types
`$env/dynamic` from the present environment, and a missing key becomes `string | undefined` and
breaks `svelte-check`.

---

## Database and Migrations

- **MySQL** + **Prisma v6**, schema in `prisma/schema.prisma`, with `prisma-json-types-generator`.
- Models: `User`, `Session`, `Key`, `Token`, `Event`, `Member`, `Team`, `Period`, `Subscribe`,
  `Page`, `Field`, `View`, `Tag`, `Milestone`, `Badge`, `Media`, `Message`, `Product`, `Checkout`.
- The Prisma client is extended with query middleware in `#lib/server/prisma.ts`:
  - Event soft deletes (renames ID/name instead of hard delete).
  - Event date auto-sync when periods are created/updated/deleted.
  - User data duplicated onto linked `Member` records on create/update.

---

## Authentication and Authorization

- Sessions are handled by **Lucia v2** with a Prisma adapter; `hooks.server.ts` attaches
  `locals.auth`.
- Users authenticate via email + password or Google OAuth.
- Accounts can also be **created by an organizer through an invitation**: such a user exists but
  has no password, and must go through the password-reset link to claim the account.
  `#lib/me/Login.svelte` handles this case explicitly.
- Role hierarchy within an event: `member` → `leader` → `admin` → `owner`.
- A special `ROOT_USER` email bypasses all permission checks.
- Permission checks go through `permission.*` helpers from `#lib/server/permission.ts`, in `load`
  functions and remote functions.
- Member roles are computed dynamically (`isAdmin`, `leaderOf`…) and merged into
  `MemberWithComputedValues`.

---

## Payments, Email, Media

- **Tiers**: events sit on `basic`, `standard`, `premium` or `pro` (`EventTier` enum), with member
  quotas in `#lib/constant` enforced by `computeIsTierQuotaReached` in `#lib/tierQuota.ts`. Prices
  are declared in CHF only; the euro is derived from the ECB rate, rounded up (`getPricing` in
  `#lib/server/currency.ts`, for display and checkout alike). Visitors whose browser announces a
  euro-zone region read it below the CHF price and pay in euros by default; `?currency=` on the
  checkout page overrides it. A euro session creates a one-off
  Stripe price, so the plan is read from the session's `priceId` metadata. Stripe
  handles checkout sessions and webhook validation; the webhook endpoint is
  `/me/checkouts/validation` (`+server.ts`, POST), and signatures are verified with
  `PRIVATE_STRIPE_WEBHOOK_KEY`.
- **Email**: Svelte components in `#lib/email/`, rendered server-side with `render()` from
  `svelte/server` (the old static `Component.render()` is gone). SMTP via Nodemailer.
  `EMAIL_DISABLED=true` logs instead of sending; CI and E2E rely on it. Transactional emails cover
  verification links, password reset, subscribe notifications
  (request/accepted/denied/cancelled), period changes and deletions (`EmailPeriodChanged`, to the
  engaged subscribers of a team out of draft), period reminders (`EmailPeriodReminder`) and checkout validation. `/root/mails/*` previews
  templates in the browser.
- **Held emails**: an event that is not published does not write to volunteers who could not get
  in. `isInviteHeld` and `isMemberMailHeld` (`#lib/event/eventAccess.ts`) decide, per recipient:
  a member with a role gets in, and so gets every email. The invitation of a member without a role
  sets `Member.invitePendingAt` instead of leaving, and a leader's request to such a member waits
  with `Subscribe.notifiedAt` null. The hold only covers a subscribe the member has never heard of
  (`isSubscribeAnnounced`: created by the member, or `notifiedAt` set): a volunteer who knows their
  slot keeps getting its status changes, period changes and reminders when the event goes back to
  draft. For the others, those emails are simply not sent and nothing replays them, since the
  proposal released at publication carries the current schedule. A proposal force-validated while
  held is released with it, announced as accepted. Reminders skip archived events altogether.
  `setEventState` releases both on publication
  (`sendPendingInvites` in `#lib/server/inviteBulk.ts`, behind the import's daily cap, and
  `sendPendingSubscribeRequests`); the owner may decline the invitations, which clears them.
  `notifiedAt` is written before the email, as `remindedAt` is, so a republication sends nothing
  twice. Those sends run **in the background** (`runInBackground`, `#lib/server/background.ts`,
  imported by its path): the request answers with what is leaving, and the `event_state` log line,
  written at once, is rewritten with what actually left (`rewriteLog`). On shutdown,
  `settleBackground` stops the loops between two items and waits for them before the email queue
  drains; what they leave keeps its marker.
- **Media**: uploads (avatars, event backgrounds, logos, posters, badge assets) are stored on the
  local filesystem under `MEDIA_DIR` (default `./media`), recorded in the `Media` table with
  relations to `User`, `Event` and `Badge`, and served by `/media/[mediaId]`. `sharp` handles
  image processing.
- **Demo videos** (the landing's `Workflow.svelte`) are not in the repo. cademo films them from
  the scenarios in `demos/` into `demos/.out/videos` (ignored), and `bun run demo:publish`
  rsyncs them under content-hashed names into `MEDIA_DIR/demos` of every environment listed in
  `DEMO_TARGETS` (a script-only key, absent from `.env.example`). `/media/demos/[file]` serves
  them with byte ranges, which Safari requires to play a video, and an immutable cache. That
  folder is reserved: media ids are cuids, never `demos`. Only the manifest
  `src/lib/landing/videos.json` is committed. A video does not delta-compress: in `static/`,
  every regeneration would add its full weight to the history. In `bun run dev`, Vite serves
  `./media` itself (`server.fs.allow`) before the route is reached. The `cademo` skill
  (provided by cademo, overwritten by `cademo init --skill`: never edit it here) covers writing
  and filming a demo; publishing is benev's own step:
  - Once the user has approved the video, `bun run demo:publish` (`scripts/publish-demos.ts`)
    uploads what changed to every target and merges the URLs into the manifest. Commit the
    manifest, never the MP4.
  - The landing reads a demo by its id (`demo('<id>', title)` in `Workflow.svelte`), the docs
    through `<DemoVideo id="<id>">` (see « La documentation »): an id missing from the manifest
    does not compile, and a unit test checks the `.svx` sources as well.
  - `DEMO_TARGETS` in `.env`: space-separated rsync destinations, the local one
    (`./media/demos`) and the media volume of each Dokploy environment
    (`root@host:/var/lib/docker/volumes/<volume>/_data/demos`, SSH key access). If it is
    missing, tell the user rather than copying the video into `static/`.

---

## Security Considerations

- **Server-only imports**: never import `#lib/server` or Prisma into client code. SvelteKit errors
  at build time, but stay vigilant with dynamic imports.
- **Validation**: every remote function takes a Zod schema. Do not hand-parse `FormData`.
- **Account enumeration**: auth flows must answer identically whether or not an account exists.
  `loginUser` returns a single `invalid_credentials` error, same message, for both unknown email
  and wrong password;
  `resetPassword` returns silently for unknown addresses.
- **Auth redirects**: unauthenticated users go to `/auth?redirectTo=...`. Unauthorized users get
  HTTP 403.
- **Soft deletes**: events are soft-deleted by renaming their ID/name and setting `deletedAt`,
  preserving referential integrity.

---

## Useful Context for Agents

- **French-first**: all user-facing strings are in French, including error messages, which the
  server writes in French where it raises them (see the error rule under Mutations). That French
  is **inclusive**: epicene wording first, the midpoint otherwise (`organisateur·ice`,
  `invité·e`); the rule and its separator live in `PRODUCT.md`.
- **Manual edits between prompts**: the user frequently edits files manually between prompts.
  **Always re-read a file before modifying it.** Do not assume it still matches your last edit.
- **Never commit**: leave changes in the working tree. The user commits. One exception: a session
  running in a worktree (`.claude/worktrees/*`) commits its work as it goes, without asking;
  `/integrate` then lands those commits on `dev`, rebased, and removes the worktree.
- **Fuma first**: before writing a new input, table or dialog, check whether `fuma` already exports
  one. If it almost fits, fix it in `../fuma` rather than growing a local twin.
- **Event-scoped data**: most entities (teams, members, pages, fields, badges) belong to an
  `Event`; queries should filter by `eventId`.
- **Computed member values**: `getMemberProfile` in `#lib/server/member.ts` enriches raw `Member`
  records with roles and subscription stats. Prefer it over raw Prisma queries when member
  context is needed.
- **Planning grid**: the volunteer schedule visualization is a custom drag-and-drop grid in
  `#lib/plan/`, with its own period stacking and scroll-centering logic.
- **Reusable components must not own their surface**: a component that can be mounted inside a
  `Card` (like `Login`) reads `contextContainer` from `#lib/ui/context.js` and renders bare when it
  is already carried. No nested cards.
- **Meta tags render once**: `MetaTags` does not deduplicate, so only the root layout renders it.
  Pages publish overrides through `metaTags` in their `load` data.
- **Brand naming in UI**: use "benevio" (lowercase) in user-facing copy. Technical references
  (URLs, repo names) may still use "benev".
