<script lang="ts">
  // Setup: what has to be in place before a film can be made, and the choices made once. It is
  // the whole page while something required is missing (`first`), and a page of its own the
  // header opens afterwards.
  import { tick } from 'svelte';
  import Icon from '../Icon.svelte';
  import { format, hasMessage, t, type MessageKey } from '../i18n';
  import { unfold } from '../motion';
  import type { Agent, KeyCheck, KeyRow, Overview, Settings, Tool, UsualModels } from '../types';
  import ManualSkills from './ManualSkills.svelte';
  import SetupCapture from './SetupCapture.svelte';
  import SetupFilms from './SetupFilms.svelte';
  import SetupItem from './SetupItem.svelte';
  import SetupPolish from './SetupPolish.svelte';
  import SetupUpdates from './SetupUpdates.svelte';
  import VoiceChoice from './VoiceChoice.svelte';
  import {
    announce,
    busy,
    call,
    copyText,
    fail,
    needs,
    patchSetup,
    refresh,
    reveal,
    run,
    saveSettings,
    skillsBehind,
  } from './session';

  interface Props {
    overview: Overview;
    /** Setup is the page: the first thing a new user sees. */
    first?: boolean;
    onskip?: () => void;
    /** Leaves Setup once everything required is there: the first film is next. */
    oncontinue?: () => void;
    /** Back to the start page, when Setup was opened from the header. */
    onclose?: (() => void) | null;
  }

  let {
    overview,
    first = false,
    onskip = () => {},
    oncontinue = () => {},
    onclose = null,
  }: Props = $props();

  type Location = 'eu' | 'us' | 'global';
  type Step = 'agent' | 'tools';
  type ModelSetting =
    | 'narrationModel'
    | 'narrationVoice'
    | 'transcriptionModel'
    | 'musicModel'
    | 'dictationModel'
    | 'styleModel';

  /** What a key is used for, in the order Setup lists the models. */
  const ROLES = ['voice', 'timings', 'music', 'dictation', 'style'] as const;
  /** Google Cloud's regions; the EU is the default. */
  const LOCATIONS: Location[] = ['eu', 'us', 'global'];
  /** The fields of the models form: the setting, its label and the usual value it shows. */
  const MODEL_FIELDS: { setting: ModelSetting; label: MessageKey; usual: keyof UsualModels }[] = [
    { setting: 'narrationModel', label: 'setup.models.field.narration', usual: 'narration' },
    { setting: 'narrationVoice', label: 'setup.models.field.voice', usual: 'voice' },
    { setting: 'transcriptionModel', label: 'setup.models.timings', usual: 'transcription' },
    { setting: 'musicModel', label: 'setup.models.music', usual: 'music' },
    { setting: 'dictationModel', label: 'setup.models.dictation', usual: 'dictation' },
    { setting: 'styleModel', label: 'setup.models.style', usual: 'style' },
  ];

  // Keys: what is typed stays in this page until Save sends it once. It is never read back.
  let drafts = $state<Record<string, string>>({});
  let replacing = $state<Record<string, boolean>>({});
  let checks = $state<Record<string, KeyCheck | 'checking'>>({});
  /** Tools whose installation window was opened from here. */
  let installing = $state<Record<string, boolean>>({});
  /** The keys of the `.env` file are in the app, but the file holds more and stays. */
  let envKept = $state(false);
  /** The providers few people need are folded away until asked for or holding a key. */
  let moreOpen = $state(false);
  /** Google Cloud: the user chose a key over the Google sign-in. */
  let cloudByKey = $state(false);
  /** Google Cloud: the sign-in window was opened from here. */
  let signingIn = $state(false);
  // Google Cloud's project and region, while they are being changed.
  let placeOpen = $state(false);
  let placeProject = $state('');
  let placeLocation = $state<Location>('eu');
  // The models form, for people who know the exact model IDs.
  let modelsOpen = $state(false);
  let modelDrafts = $state<Record<ModelSetting, string>>({
    narrationModel: '',
    narrationVoice: '',
    transcriptionModel: '',
    musicModel: '',
    dictationModel: '',
    styleModel: '',
  });

  /** The item whose action comes next. It alone carries the primary button. */
  function nextItem(state: Overview['setup'], open: typeof missing): string {
    if (open.includes('agent')) {
      const waiting = state.agents.find((agent) => agent.found && agent.canInstall);
      return `agent-${(waiting ?? state.agents[0]).id}`;
    }
    const tool = state.tools.find((item) => !item.optional && !item.ok);
    return tool ? `tool-${tool.id}` : '';
  }

  function installSkills(agent: Agent) {
    void run(`agent-${agent.id}`, async () => {
      const result = await call<{ copied: string[]; updated: string[]; agents: Agent[] }>(
        `/api/app/agents/${agent.id}/skills`,
      );
      patchSetup({ agents: result.agents });
      const [added, updated] = [result.copied.length, result.updated.length];
      announce(
        added && updated
          ? $t('setup.agent.synced', { agent: agent.title })
          : updated
            ? $t('setup.agent.updated', { count: updated, agent: agent.title })
            : added
              ? $t('setup.agent.added', { count: added, agent: agent.title })
              : $t('setup.agent.nothing'),
      );
    });
  }

  function installTool(tool: Tool) {
    void run(`tool-${tool.id}`, async () => {
      await call(`/api/app/tools/${tool.id}/install`);
      installing = { ...installing, [tool.id]: true };
    });
  }
  /** Puts the app on the desktop and in the Start menu, as an installer would. */
  function makeShortcut() {
    void run('shortcut', async () => {
      const result = await call<{ shortcut: Overview['setup']['shortcut'] }>('/api/app/shortcut');
      patchSetup({ shortcut: result.shortcut });
      announce($t('setup.shortcut.made'));
    });
  }

  /** Moves the keys of the `.env` file into the app, encrypted, and the file to the recycle bin. */
  function adoptKeys() {
    void run('adopt-keys', async () => {
      const result = await call<{ keys: KeyRow[]; removed: boolean }>('/api/app/keys/adopt');
      patchSetup({ keys: result.keys });
      envKept = !result.removed;
      if (result.removed) announce($t('setup.env.moved'));
      await refresh();
    });
  }

  /** Chrome DevTools MCP: its project, and the coding agents that have it or lack it. */
  const BROWSER_PAGE = 'https://github.com/ChromeDevTools/chrome-devtools-mcp';
  async function copyBrowserTask() {
    const task = $t('setup.browser.task', { url: BROWSER_PAGE });
    if (!(await copyText(task, $t('setup.tool.taskCopied')))) fail($t('common.copyBlocked'));
  }

  /** A task the coding agent can carry out instead of the user typing commands. */
  async function copyTask(tool: Tool) {
    // Earshot is the one tool that comes with a command of its own.
    const task = $t('setup.tool.earshot.task', { command: tool.command || '', url: tool.get });
    if (!(await copyText(task, $t('setup.tool.taskCopied')))) fail($t('common.copyBlocked'));
  }

  function saveKey(key: KeyRow) {
    const value = (drafts[key.name] || '').trim();
    if (!value) return;
    void run(`key-${key.name}`, async () => {
      const result = await call<{ keys: KeyRow[] }>(`/api/app/keys/${key.name}`, 'POST', {
        value,
      });
      drafts = { ...drafts, [key.name]: '' };
      replacing = { ...replacing, [key.name]: false };
      patchSetup({ keys: result.keys });
      await checkKey(key);
      void refresh();
    });
  }
  async function checkKey(key: KeyRow) {
    checks = { ...checks, [key.name]: 'checking' };
    let result: KeyCheck;
    try {
      result = await call<KeyCheck>(`/api/app/keys/${key.name}/test`);
    } catch (cause) {
      result = {
        ok: false,
        state: 'refused',
        detail: cause instanceof Error ? cause.message : String(cause),
      };
    }
    checks = { ...checks, [key.name]: result };
  }
  function removeKey(key: KeyRow) {
    void run(`key-${key.name}`, async () => {
      const result = await call<{ keys: KeyRow[] }>(`/api/app/keys/${key.name}`, 'DELETE');
      const { [key.name]: _gone, ...rest } = checks;
      checks = rest;
      patchSetup({ keys: result.keys });
      announce($t('setup.key.removed', { provider: key.title }));
      void refresh();
    });
  }

  /** What a check of a key found, in the app's language. */
  function checkText(key: KeyRow, check: KeyCheck): string {
    if (check.state === 'none') return $t('setup.key.check.none');
    if (check.state === 'refused' && check.signIn) return signInRefused(check);
    if (check.state === 'refused')
      return [
        $t('setup.key.check.refused', { detail: check.detail || '' }),
        // The EU address takes only projects that live in the EU, which most do not.
        key.region === 'eu' ? $t('setup.openai.euRefused') : '',
      ]
        .filter(Boolean)
        .join(' ');
    if (check.state === 'partial')
      return $t(check.signIn ? 'setup.key.check.partialSignIn' : 'setup.key.check.partial', {
        models: $format.and(check.missing || []),
      });
    if (check.signIn) return $t('setup.key.check.worksSignIn');
    if (typeof check.creditLeft === 'number')
      return $t('setup.key.check.credit', { amount: $format.dollars(check.creditLeft) });
    if (check.creditLeft !== undefined) return $t('setup.key.check.works');
    if (key.name === 'OPENAI_API_KEY') return $t('setup.key.check.worksDictation');
    if (key.name === 'GOOGLE_CLOUD_API_KEY') return $t('setup.key.check.worksCloud');
    return $t('setup.key.check.worksAll');
  }

  /** Why Google Cloud turned the user's Google sign-in away, and where to go from there. */
  function signInRefused(check: KeyCheck): string {
    if (!check.project) return $t('setup.cloud.needsProject');
    const why =
      check.reason === 'CONSUMER_INVALID'
        ? $t('setup.cloud.refused.project')
        : check.reason === 'SERVICE_DISABLED'
          ? $t('setup.cloud.refused.apiOff')
          : $t('setup.cloud.refused.said', { detail: check.detail || '' });
    const next = !check.usable
      ? ''
      : check.usable.length
        ? $t('setup.cloud.usable', { projects: $format.and(check.usable) })
        : check.reason === 'SERVICE_DISABLED'
          ? ''
          : $t('setup.cloud.noUsable');
    return [$t('setup.cloud.refused', { project: check.project }), why, next]
      .filter(Boolean)
      .join(' ');
  }
  /** Points Google Cloud at another project of the sign-in and checks again. */
  function useProject(key: KeyRow, project: string) {
    void saveAndCheck(key, { googleCloudProject: project }, $t('setup.cloud.saved'));
  }

  /** Opens the window that signs the user in with Google; the app notices the sign-in itself. */
  function signIn() {
    void run('google-sign-in', async () => {
      await call('/api/app/google/sign-in');
      signingIn = true;
    });
  }
  function openPlace() {
    placeProject = settings.googleCloudProject ?? '';
    placeLocation = settings.googleCloudLocation ?? 'eu';
    placeOpen = true;
  }
  /** Saves where a key's requests go and asks the provider again; says whether it was saved. */
  async function saveAndCheck(key: KeyRow, changes: Partial<Settings>, said: string) {
    const saved = await saveSettings(changes, said);
    if (saved) {
      await refresh();
      if (key.present) await checkKey(key);
    }
    return saved;
  }
  function savePlace(key: KeyRow) {
    // The server cleans the project ID; the EU is the default and is saved as no choice.
    void saveAndCheck(
      key,
      {
        googleCloudProject: placeProject || null,
        googleCloudLocation: placeLocation === 'eu' ? null : placeLocation,
      },
      $t('setup.cloud.saved'),
    ).then((saved) => {
      if (saved) placeOpen = false;
    });
  }
  function setOpenAiRegion(key: KeyRow, eu: boolean) {
    void saveAndCheck(
      key,
      { openAiRegion: eu ? 'eu' : null },
      $t('setup.openai.saved', { address: eu ? 'eu.api.openai.com' : 'api.openai.com' }),
    );
  }

  function openModels() {
    for (const field of MODEL_FIELDS) modelDrafts[field.setting] = settings[field.setting] ?? '';
    modelsOpen = true;
  }
  /** Preview the recommendations without writing settings. VoiceChoice keeps a compatible voice. */
  async function recommendModels() {
    if (!modelsOpen) openModels();
    for (const { setting } of MODEL_FIELDS) {
      if (setting !== 'narrationVoice') modelDrafts[setting] = '';
    }
    await tick();
    document.querySelector<HTMLInputElement>('#models-form input')?.focus();
  }

  /** Saves the typed models; empty fields follow future recommendations. */
  function saveModels() {
    // The server cleans what was pasted: spaces, quotes, the `models/` Google puts in front.
    const changes: Partial<Record<ModelSetting, string | null>> = {};
    for (const field of MODEL_FIELDS) changes[field.setting] = modelDrafts[field.setting] || null;
    // A model the server refused leaves the form open with what was typed.
    void saveSettings(changes, $t('setup.models.saved')).then(async (saved) => {
      if (!saved) return;
      modelsOpen = false;
      // The key checks name the dictation model.
      await refresh();
    });
  }
  const setup = $derived(overview.setup);
  // A Mac keeps the keys readable for the user only, not encrypted, and installs in Terminal.
  const mac = $derived(overview.system === 'macos');
  const settings = $derived(overview.settings);
  const missing = $derived(needs(overview));
  const required = $derived(setup.tools.filter((tool) => !tool.optional));
  const optional = $derived(setup.tools.filter((tool) => tool.optional));
  // Two steps before the first film: an agent with the skills, and the tools. What comes
  // after them is optional and has no number, API keys included: a film works without one.
  const steps = $derived({
    agent: !missing.includes('agent'),
    tools: required.every((tool) => tool.ok),
  });
  const total = $derived(Object.keys(steps).length);
  const done = $derived(Object.values(steps).filter(Boolean).length);
  const current = $derived((Object.keys(steps) as Step[]).find((step) => !steps[step]));
  const next = $derived(first ? nextItem(setup, missing) : '');
  // The user's own voice is ready whenever a film is: it needs a microphone or a file, no key.
  const readyParts = $derived(
    (['picture', 'ownVoice', 'voice', 'music', 'soundEffects'] as const)
      .filter((part) => (part === 'ownVoice' ? setup.can.picture : setup.can[part]))
      .map((part) => $t(`setup.part.${part}`)),
  );
  const readyAgents = $derived(
    setup.agents.filter((agent) => agent.ready).map((agent) => agent.title),
  );
  const behind = $derived(skillsBehind(overview, $t('manual.title')));
  const mainKeys = $derived(setup.keys.filter((key) => !key.more));
  const moreKeys = $derived(setup.keys.filter((key) => key.more));
  // A provider with a key stays in sight.
  const moreHeld = $derived(moreKeys.some((key) => key.present));
  const moreShown = $derived(moreOpen || moreHeld);
  const chosenModels = $derived(MODEL_FIELDS.filter((field) => settings[field.setting]));
  const canRecommend = $derived(
    MODEL_FIELDS.some(
      ({ setting }) =>
        setting !== 'narrationVoice' && (modelsOpen ? modelDrafts[setting] : settings[setting]),
    ),
  );
  const shortcut = $derived(setup.shortcut);
  const shortcutDone = $derived(shortcut.desktop === 'here' && shortcut.startMenu === 'here');
  const shortcutElsewhere = $derived(
    shortcut.desktop === 'elsewhere' || shortcut.startMenu === 'elsewhere',
  );
  // Asking again is for after an installation outside the app; with nothing open it has no job.
  const somethingOpen = $derived(
    missing.length > 0 ||
      setup.tools.some((tool) => !tool.ok) ||
      behind.length > 0 ||
      (!!shortcut.app && !shortcutDone),
  );
  const agentsHere = $derived(setup.agents.filter((agent) => agent.found));
  const withBrowser = $derived(
    agentsHere.filter((agent) => agent.browser).map((agent) => agent.title),
  );
  const withoutBrowser = $derived(
    agentsHere.filter((agent) => !agent.browser).map((agent) => agent.title),
  );
</script>

<!-- A page of another site, in a tab of its own. -->
{#snippet site(href: string, label: string, primary: boolean)}<a
    class={['button', { primary }]}
    {href}
    target="_blank"
    rel="noreferrer"
  >
    {label}<Icon name="external" size={16} />
  </a>{/snippet}

<!-- One provider's key: what it is for, the models it serves, its check and its field. -->
{#snippet keyItem(key: KeyRow)}
  {const id = $derived(`key-${key.name}`)}
  {const check = $derived(checks[key.name])}
  {const typed = $derived(!!(drafts[key.name] || '').trim())}
  {const own = $derived(key.present && key.source === 'app')}
  {const refused = $derived(typeof check === 'object' && check.state === 'refused')}
  {const google = $derived(!!key.place && !key.present)}
  <SetupItem title={key.title} done={key.present && key.ready !== false && !refused}>
    <span>{$t(`setup.key.${key.name}.why`)}</span>
    <dl class="setup-models">
      {#each ROLES.filter((role) => key.models[role]) as role (role)}
        <dt>{$t(`setup.models.${role}`)}</dt>
        <dd>{key.models[role]}</dd>
      {/each}
    </dl>
    {#if google}<span>{$t('setup.cloud.signInWhy')}</span>
      {#if signingIn}<span class="setup-note" role="status">
          {$t(mac ? 'setup.cloud.signingInMac' : 'setup.cloud.signingIn')}
        </span>{/if}
      {#if !cloudByKey}<button class="text-link" onclick={() => (cloudByKey = true)}>
          {$t('setup.cloud.useKey')}
        </button>{/if}
    {/if}
    {#if key.place && (key.present || cloudByKey)}
      {#if key.source === 'google' && !key.place.project}<span class="setup-note failed">
          {$t('setup.cloud.needsProject')}
        </span>{:else}<span>
          {key.place.project
            ? $t('setup.cloud.place', {
                project: key.place.project,
                location: key.place.location,
              })
            : $t('setup.cloud.express')}
          {#if key.place.fixed}{$t('setup.cloud.fixed')}{/if}
        </span>{/if}
      {#if !key.place.fixed && !placeOpen}<button
          class="text-link"
          aria-label={$t('setup.cloud.changeFor')}
          onclick={openPlace}
        >
          {$t('setup.cloud.change')}
        </button>{/if}
    {/if}
    {#if key.region}
      <label class="setup-check">
        <input
          type="checkbox"
          checked={key.region === 'eu'}
          disabled={$busy === 'settings'}
          onchange={(event) => setOpenAiRegion(key, event.currentTarget.checked)}
        /><span>{$t('setup.openai.eu')}</span>
      </label>
      <span class="model-hint">{$t('setup.openai.euHint')}</span>
    {/if}
    {#if key.present && key.source}<span>{$t(`setup.key.source.${key.source}`)}</span>{/if}
    {#if check === 'checking'}<span class="setup-note" role="status">
        <span class="loader small"></span>{$t('setup.key.asking', {
          provider: key.title,
        })}
      </span>{:else if check}<span class={['setup-note', { failed: !check.ok }]} role="status">
        {checkText(key, check)}
      </span>
      {#if refused && check.signIn && !key.place?.fixed && !placeOpen}
        {#if check.usable?.length}<span class="setup-links">
            {#each check.usable.slice(0, 3) as project (project)}<button
                class="text-link"
                disabled={$busy === 'settings'}
                onclick={() => useProject(key, project)}
              >
                {$t('setup.cloud.use', { project })}
              </button>{/each}
          </span>{:else if check.reason === 'SERVICE_DISABLED' && check.project}<a
            class="text-link"
            href={`https://console.cloud.google.com/apis/library/aiplatform.googleapis.com?project=${encodeURIComponent(check.project)}`}
            target="_blank"
            rel="noreferrer"
          >
            {$t('setup.cloud.enableApi')}
          </a>{/if}
      {/if}
    {/if}
    {#if own && !replacing[key.name]}<span class="setup-links">
        <button class="text-link" onclick={() => (replacing = { ...replacing, [key.name]: true })}>
          {$t('setup.key.replace')}
        </button>
        <button class="text-link" disabled={$busy === id} onclick={() => removeKey(key)}>
          {$t('setup.key.remove')}
        </button>
      </span>{/if}
    {#snippet action()}
      {#if key.present}<button
          class="button"
          disabled={check === 'checking'}
          onclick={() => checkKey(key)}
        >
          {$t('setup.key.check')}
        </button>{:else if google}<button
          class="button"
          disabled={$busy === 'google-sign-in'}
          onclick={signIn}
        >
          {$t('setup.cloud.signIn')}
        </button>{:else}{@render site(key.get, $t('setup.key.get'), next === id && !typed)}{/if}
    {/snippet}
    {#snippet below()}
      {#if (!key.present && (!google || cloudByKey)) || (own && replacing[key.name])}
        <form
          class="key-form"
          onsubmit={(event) => {
            event.preventDefault();
            saveKey(key);
          }}
        >
          <input
            type="password"
            name={id}
            autocomplete="off"
            spellcheck="false"
            placeholder={$t('setup.key.placeholder')}
            aria-label={$t('setup.key.label', { provider: key.title })}
            bind:value={drafts[key.name]}
          />
          <button
            class={['button', { primary: next === id && typed }]}
            type="submit"
            disabled={!typed || $busy === id}
          >
            {$t('common.save')}
          </button>
          {#if replacing[key.name]}<button
              class="text-link"
              type="button"
              onclick={() => (replacing = { ...replacing, [key.name]: false })}
            >
              {$t('common.cancel')}
            </button>{/if}
        </form>
      {/if}
      {#if key.place && placeOpen}
        <form
          class="key-form place-form"
          transition:unfold
          onsubmit={(event) => {
            event.preventDefault();
            savePlace(key);
          }}
        >
          <div class="place-fields">
            <input
              type="text"
              name="google-cloud-project"
              autocomplete="off"
              spellcheck="false"
              placeholder={$t('setup.cloud.project')}
              aria-label={$t('setup.cloud.project')}
              aria-describedby="place-hint"
              bind:value={placeProject}
            />
            <select aria-label={$t('setup.cloud.location')} bind:value={placeLocation}>
              {#each LOCATIONS as location (location)}<option value={location}>
                  {$t(`setup.cloud.location.${location}`)}
                </option>{/each}
            </select>
          </div>
          <button class="button" type="submit" disabled={$busy === 'settings'}>
            {$t('common.save')}
          </button>
          <span class="model-hint" id="place-hint">{$t('setup.cloud.hint')}</span>
          <span class="setup-links">
            <button class="text-link" type="button" onclick={() => (placeOpen = false)}>
              {$t('common.cancel')}
            </button>
          </span>
        </form>
      {/if}
    {/snippet}
  </SetupItem>
{/snippet}

<!-- A group's title and what it is for. The three required steps carry their number, or a
     check once done; optional groups keep the column free, so every title starts in one line. -->
{#snippet heading(step: Step | null, id: string, title: string, why: string)}
  <header class="setup-heading">
    <span
      class={[
        'setup-step',
        { numbered: step, done: step && steps[step], current: step && current === step },
      ]}
      aria-hidden="true"
    >
      {#if step && steps[step]}<Icon name="check" size={14} />{:else if step}{Object.keys(
          steps,
        ).indexOf(step) + 1}{/if}
    </span>
    <h3 {id}>
      {title}{#if step}<span class="sr-only">
          : {$t(steps[step] ? 'setup.done' : 'setup.todo')}
        </span>{/if}
    </h3>
    <p>{why}</p>
  </header>
{/snippet}

<section class={first ? 'first-run' : 'home-section'} aria-labelledby="setup-title">
  {#if first}
    <h1 id="setup-title">{$t('setup.first.title')}</h1>
    <p class="first-lead">
      {done === total ? $t('setup.first.ready') : $t('setup.first.lead', { done, total })}
    </p>
    <div class="setup-progress" aria-hidden="true">
      {#each Object.values(steps) as step, index (index)}<span class={{ done: step }}></span>{/each}
    </div>
  {:else}
    <div class="home-heading">
      <h2 id="setup-title">{$t('setup.title')}</h2>
      <p class="home-summary">
        {#if missing.length}{$t('setup.incomplete')}{:else if behind.length}{$t(
            'setup.skillsOutdated',
            { agents: $format.and(behind) },
          )}{:else}{$t('setup.ready', {
            parts: $format.and(readyParts),
          })}{readyAgents.length ? ` · ${$format.and(readyAgents)}` : ''}{/if}
      </p>
    </div>
  {/if}

  <div class="setup">
    <section class="setup-group" aria-labelledby="setup-agent">
      {@render heading('agent', 'setup-agent', $t('setup.agent.title'), $t('setup.agent.why'))}
      <ul class="setup-list">
        {#each setup.agents as agent (agent.id)}
          {const id = $derived(`agent-${agent.id}`)}
          {const hint = $derived(`setup.agent.${agent.id}`)}
          <SetupItem title={agent.title} done={agent.ready}>
            <span>
              {#if !agent.found}{$t('setup.agent.absent')}{:else if agent.missing.length}{$t(
                  'setup.agent.missing',
                  { count: agent.missing.length, total: agent.skills },
                )}{:else if agent.outdated.length}{$t('setup.agent.outdated', {
                  count: agent.outdated.length,
                })}{:else}{$t('setup.agent.ready')}{/if}
            </span>
            {#if hasMessage(hint)}<span>{$t(hint)}</span>{/if}
            {#snippet action()}
              {#if !agent.found}{@render site(
                  agent.get,
                  $t('setup.get', { name: agent.title }),
                  next === id,
                )}{:else if (agent.missing.length || agent.outdated.length) && agent.canInstall}<button
                  class={['button', { primary: next === id }]}
                  title={agent.missing.length ? undefined : $t('setup.agent.updateHint')}
                  disabled={$busy === id}
                  onclick={() => installSkills(agent)}
                >
                  {$t(agent.missing.length ? 'setup.agent.add' : 'setup.agent.update')}
                </button>{/if}
            {/snippet}
          </SetupItem>
        {/each}
        <ManualSkills {overview} />
      </ul>
    </section>

    <section class="setup-group" aria-labelledby="setup-tools">
      {@render heading('tools', 'setup-tools', $t('setup.tools.title'), $t('setup.tools.why'))}
      <ul class="setup-list">
        {#each required as tool (tool.id)}
          {const id = $derived(`tool-${tool.id}`)}
          <SetupItem title={tool.title} done={tool.ok}>
            <span>{$t(`setup.tool.${tool.id}.why`)}</span>
            {#if !tool.ok && installing[tool.id]}<span class="setup-note" role="status">
                {$t('setup.tool.installing', { name: tool.title })}
              </span>{/if}
            {#if !tool.ok && tool.install}<a
                class="text-link"
                href={tool.get}
                target="_blank"
                rel="noreferrer"
              >
                {$t('setup.tool.page')}
              </a>{/if}
            {#snippet action()}
              {#if !tool.ok && tool.install}<button
                  class={['button', { primary: next === id }]}
                  disabled={$busy === id}
                  onclick={() => installTool(tool)}
                >
                  {$t('setup.tool.install')}
                </button>{:else if !tool.ok}{@render site(
                  tool.get,
                  $t('setup.tool.page'),
                  next === id,
                )}{/if}
            {/snippet}
          </SetupItem>
        {/each}
      </ul>
    </section>

    {#if shortcut.app}
      <section class="setup-group" aria-labelledby="setup-shortcut">
        {@render heading(
          null,
          'setup-shortcut',
          $t('setup.shortcut.title'),
          $t('setup.shortcut.why'),
        )}
        <ul class="setup-list">
          <SetupItem title={$t('setup.shortcut.item')} done={shortcutDone}>
            <span>
              {$t(
                shortcutDone
                  ? 'setup.shortcut.ready'
                  : shortcutElsewhere
                    ? 'setup.shortcut.elsewhere'
                    : 'setup.shortcut.missing',
              )}
            </span>
            {#snippet action()}
              {#if !shortcutDone}<button
                  class="button"
                  disabled={$busy === 'shortcut'}
                  onclick={makeShortcut}
                >
                  {$t(shortcutElsewhere ? 'setup.shortcut.renew' : 'setup.shortcut.make')}
                </button>{/if}
            {/snippet}
          </SetupItem>
        </ul>
      </section>
    {/if}

    <section class="setup-group" aria-labelledby="setup-keys">
      {@render heading(
        null,
        'setup-keys',
        $t('setup.key.title'),
        $t(mac ? 'setup.key.whyMac' : 'setup.key.why'),
      )}
      <div class="setup-keys">
        {#if setup.envFile}
          <ul class="setup-list">
            <SetupItem title={$t('setup.env.title')} done={false}>
              <span>
                {$t(
                  envKept
                    ? mac
                      ? 'setup.env.keptMac'
                      : 'setup.env.kept'
                    : mac
                      ? 'setup.env.whyMac'
                      : 'setup.env.why',
                  {
                    file: setup.envFile,
                  },
                )}
              </span>
              {#snippet action()}
                {#if !envKept}<button
                    class="button"
                    disabled={$busy === 'adopt-keys'}
                    onclick={adoptKeys}
                  >
                    {$t('setup.env.adopt')}
                  </button>{/if}
              {/snippet}
            </SetupItem>
          </ul>
        {/if}
        <dl class="setup-what">
          <div>
            <dt>{$t('setup.without.title')}</dt>
            <dd>{$t('setup.without.what')}</dd>
          </div>
          <div>
            <dt>{$t('setup.with.title')}</dt>
            <dd>{$t('setup.with.what')}</dd>
          </div>
        </dl>
        <ul class="setup-list">
          {#each mainKeys as key (key.name)}{@render keyItem(key)}{/each}
        </ul>
        {#if moreKeys.length && !moreHeld}<button
            class="text-link setup-more"
            aria-expanded={moreShown}
            aria-controls="setup-more-keys"
            onclick={() => (moreOpen = !moreOpen)}
          >
            {$t('setup.more.toggle', {
              providers: $format.and(moreKeys.map((key) => key.title)),
            })}
          </button>{/if}
        {#if moreShown}
          <ul class="setup-list" id="setup-more-keys" transition:unfold>
            {#each moreKeys as key (key.name)}{@render keyItem(key)}{/each}
          </ul>
        {/if}
      </div>
    </section>

    {#if !first}
      <section class="setup-group" aria-labelledby="setup-films">
        {@render heading(null, 'setup-films', $t('setup.films.title'), $t('setup.films.why'))}
        <SetupFilms {overview} />
      </section>

      <section class="setup-group" aria-labelledby="setup-polish">
        {@render heading(null, 'setup-polish', $t('setup.polish.title'), $t('setup.polish.why'))}
        <SetupPolish {overview} />
      </section>

      <!-- Only Windows can take these pictures so far. -->
      {#if overview.system === 'windows'}
        <section class="setup-group" aria-labelledby="setup-capture">
          {@render heading(
            null,
            'setup-capture',
            $t('setup.capture.title'),
            $t('setup.capture.why'),
          )}
          <SetupCapture {overview} />
        </section>
      {/if}

      <section class="setup-group" aria-labelledby="setup-updates">
        {@render heading(null, 'setup-updates', $t('setup.updates.title'), $t('setup.updates.why'))}
        <SetupUpdates {overview} />
      </section>

      <section class="setup-group" aria-labelledby="setup-models">
        {@render heading(null, 'setup-models', $t('setup.models.title'), $t('setup.models.why'))}
        <ul class="setup-list">
          <SetupItem
            title={$t(chosenModels.length ? 'setup.models.own' : 'setup.models.usual')}
            done={null}
          >
            <span>
              {chosenModels.length
                ? chosenModels
                    .map((field) => `${$t(field.label)} ${settings[field.setting]}`)
                    .join(' · ')
                : $t('setup.models.usualWhy')}
            </span>
            {#if canRecommend}
              <button
                type="button"
                class="text-link recommend-models"
                disabled={$busy === 'settings'}
                aria-controls="models-form"
                onclick={recommendModels}
              >
                {$t('setup.models.recommend')}
              </button>
            {/if}
            {#snippet action()}
              <button
                class="button"
                aria-expanded={modelsOpen}
                aria-controls="models-form"
                onclick={() => (modelsOpen ? (modelsOpen = false) : openModels())}
              >
                {$t('setup.models.change')}
              </button>
            {/snippet}
            {#snippet below()}
              {#if modelsOpen}
                <form
                  class="models-form"
                  id="models-form"
                  transition:unfold
                  onsubmit={(event) => {
                    event.preventDefault();
                    saveModels();
                  }}
                >
                  <div class="models-fields">
                    {#each MODEL_FIELDS as field (field.setting)}
                      <label>
                        <span>{$t(field.label)}</span>
                        {#if field.setting === 'narrationVoice'}<VoiceChoice
                            model={modelDrafts.narrationModel.trim() || setup.models.narration}
                            voices={setup.voices}
                            name={field.setting}
                            placeholder={setup.models.voice}
                            describedby="models-hint"
                            bind:value={modelDrafts.narrationVoice}
                          />{:else}<input
                            type="text"
                            class="model-id"
                            name={field.setting}
                            autocomplete="off"
                            spellcheck="false"
                            placeholder={setup.models[field.usual]}
                            aria-describedby="models-hint"
                            bind:value={modelDrafts[field.setting]}
                          />{/if}
                      </label>
                    {/each}
                  </div>
                  <div class="model-hint" id="models-hint">
                    {#if !canRecommend && chosenModels.some(({ setting }) => setting !== 'narrationVoice')}
                      <p role="status">{$t('setup.models.preview')}</p>
                    {/if}
                    {$t('setup.models.hint')}
                  </div>
                  <button class="button" type="submit" disabled={$busy === 'settings'}>
                    {$t('common.save')}
                  </button>
                  <span class="setup-links">
                    <button class="text-link" type="button" onclick={() => (modelsOpen = false)}>
                      {$t('common.cancel')}
                    </button>
                  </span>
                </form>
              {/if}
            {/snippet}
          </SetupItem>
        </ul>
      </section>
    {/if}

    {#if optional.length}
      <section class="setup-group" aria-labelledby="setup-optional">
        {@render heading(
          null,
          'setup-optional',
          $t('setup.optional.title'),
          $t('setup.optional.why'),
        )}
        <ul class="setup-list">
          {#each optional as tool (tool.id)}
            <SetupItem title={tool.title} done={tool.checking ? null : tool.ok}>
              <span>
                {$t(`setup.tool.${tool.id}.why`)}{tool.ok && tool.sounds
                  ? ` ${$t('setup.tool.sounds', { count: tool.sounds })}`
                  : ''}
              </span>
              {#if tool.checking}<span class="setup-note" role="status">
                  {$t('setup.tool.checking')}
                </span>
              {:else if !tool.ok && installing[tool.id]}<span class="setup-note" role="status">
                  {$t('setup.tool.installing', { name: tool.title })}
                </span>{/if}
              {#if !tool.ok && !tool.checking}<span class="setup-links">
                  {#if tool.command}<button class="text-link" onclick={() => copyTask(tool)}>
                      {$t('setup.tool.copyTask')}
                    </button>{/if}
                  <a class="text-link" href={tool.get} target="_blank" rel="noreferrer">
                    {$t('setup.tool.project')}
                  </a>
                </span>{/if}
              {#snippet action()}
                {#if !tool.ok && !tool.checking && tool.install}<button
                    class="button"
                    disabled={$busy === `tool-${tool.id}`}
                    onclick={() => installTool(tool)}
                  >
                    {$t('setup.tool.install')}
                  </button>{:else if !tool.ok && !tool.checking}{@render site(
                    tool.get,
                    $t('setup.tool.page'),
                    false,
                  )}{/if}
              {/snippet}
            </SetupItem>
          {/each}
          <SetupItem
            title="Chrome DevTools MCP"
            done={agentsHere.length > 0 && withoutBrowser.length === 0}
          >
            <span>
              {$t('setup.browser.why')}{withBrowser.length
                ? ` ${$t('setup.browser.has', { agents: $format.and(withBrowser) })}`
                : ''}{withBrowser.length && withoutBrowser.length
                ? ` ${$t('setup.browser.lacks', { agents: $format.and(withoutBrowser) })}`
                : ''}
            </span>
            {#if !agentsHere.length || withoutBrowser.length}<span class="setup-links">
                <a class="text-link" href={BROWSER_PAGE} target="_blank" rel="noreferrer">
                  {$t('setup.tool.project')}
                </a>
              </span>{/if}
            {#snippet action()}
              {#if !agentsHere.length || withoutBrowser.length}<button
                  class="button"
                  onclick={copyBrowserTask}
                >
                  {$t('setup.browser.copy')}
                </button>{/if}
            {/snippet}
          </SetupItem>
        </ul>
      </section>
    {/if}

    <div class="setup-foot">
      {#if first && done < total}<button class="text-link" onclick={onskip}>
          {$t('setup.skip')}
        </button>{:else if !first}<button
          class="text-link"
          onclick={() => reveal('/api/app/reveal/home')}
        >
          {$t('setup.settingsFolder')}
        </button>{/if}
      <span class="setup-foot-actions">
        {#if somethingOpen}<button
            class="button"
            title={$t('setup.checkAgainHint')}
            onclick={() => refresh(true)}
          >
            {$t('setup.checkAgain')}
          </button>{/if}
        {#if first && done === total}<button class="button primary" onclick={oncontinue}>
            {$t('setup.continue')}
          </button>{:else if onclose}<button class="button primary" onclick={onclose}>
            {$t('setup.close')}
          </button>{/if}
      </span>
    </div>
  </div>
</section>
