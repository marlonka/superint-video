<script lang="ts">
  // A film starts with one prompt for the coding agent. This builds it from a topic and a few
  // choices, in the language of the app. Left alone, the agent picks style and length to suit
  // the topic, the picture is wide and the film speaks the language the topic is written in.
  // A film chosen as the base in its menu makes the prompt start from a copy of it.
  import Icon from '../Icon.svelte';
  import { format, lengthLabel, locale, t } from '../i18n';
  import type { Overview } from '../types';
  import { onMount, tick } from 'svelte';
  import {
    FILM_LANGUAGES,
    FORMATS,
    USUAL_FORMAT,
    parseLength,
    spliceSpoken,
    styleGroups,
    styleText,
    topicLanguage,
  } from './choices';
  import Dictate from './Dictate.svelte';
  import LengthField from './LengthField.svelte';
  import { baseFilm, copyText, fail } from './session';

  interface Props {
    overview: Overview;
  }

  let { overview }: Props = $props();

  /** Style choices that are not a style: the agent picks one to suit the topic, or asks, or
   * the base film keeps its own. */
  const FIT = ':fit';
  const ASK = ':ask';
  const BASE = ':base';
  /** Who speaks the film: a TTS model, the user themselves, or nobody. */
  type Narration = 'ai' | 'own' | 'none';
  const NARRATIONS: Narration[] = ['ai', 'own', 'none'];

  let topic = $state('');
  /** Empty is the first choice of a list: the default style, or the one the topic suits. */
  let pick = $state<{ style: string; format: string; language: string; narration: Narration | '' }>(
    {
      style: '',
      format: '',
      language: '',
      narration: '',
    },
  );
  let lengthText = $state('');
  const seconds = $derived(parseLength(lengthText));
  let copied = $state(false);
  /** The prompt went to the clipboard: the next step is in the coding agent. */
  let handedOver = $state(false);
  let field: HTMLTextAreaElement;
  /** Where the cursor was when the field was left: dictated text goes there. */
  let caret = $state<[number, number] | null>(null);
  let dictating = $state(false);

  /** Puts dictated text where the cursor was, else at the end, with a space where one is due. */
  async function insert(text: string) {
    const spoken = spliceSpoken(topic, caret, text);
    topic = spoken.text;
    const at = spoken.at;
    caret = [at, at];
    await tick();
    field.focus();
    field.setSelectionRange(at, at);
  }

  // Choosing a base, the same one again too, brings this section into view, ready for the
  // topic. A base still chosen when the page comes back leaves the page where it is.
  let section: HTMLElement;
  // Transfer only the unfinished brief, in this tab, across the update's page reload.
  const draftKey = 'superint-update-draft';
  function keepBrief() {
    if (!overview.update.progress) return;
    try {
      sessionStorage.setItem(draftKey, JSON.stringify({ topic, pick, lengthText, film: base?.id }));
    } catch {
      // Storage can be disabled.
    }
  }
  onMount(() => {
    try {
      const saved = sessionStorage.getItem(draftKey);
      sessionStorage.removeItem(draftKey);
      if (saved) {
        const draft = JSON.parse(saved);
        topic = draft.topic;
        pick = draft.pick;
        lengthText = draft.lengthText ?? (draft.seconds ? lengthLabel(draft.seconds) : '');
        baseFilm.set(overview.films.find((film) => film.id === draft.film) ?? null);
      }
    } catch {
      // A stale or inaccessible draft must not prevent a new film.
    }
    let mounted = false;
    const stop = baseFilm.subscribe((film) => {
      if (film && mounted) void tick().then(showBase);
    });
    mounted = true;
    return stop;
  });
  function showBase() {
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    field.focus({ preventScroll: true });
  }

  async function copyPrompt() {
    if (!(await copyText(prompt, $t('compose.copied')))) return fail($t('compose.copyBlocked'));
    copied = true;
    handedOver = true;
    setTimeout(() => (copied = false), 4000);
  }
  // The base film as the list knows it now; one whose folder is gone is no base.
  const base = $derived(
    $baseFilm
      ? overview.films.find((film) => film.id === $baseFilm.id && film.exists) || null
      : null,
  );
  const styles = $derived(overview.styles);
  const defaultStyle = $derived(
    styles.find((style) => style.name === overview.settings.preset) || null,
  );
  const groups = $derived(styleGroups(styles.filter((s) => s.name !== defaultStyle?.name)));
  /** The style the prompt names, or FIT, ASK or BASE. */
  const style = $derived(base ? BASE : pick.style || defaultStyle?.name || FIT);
  const pickedStyle = $derived(styles.find((entry) => entry.name === style) || null);
  // Only the formats the style can make; wide unless someone picks another. A copy keeps the
  // format of its base unless someone picks another.
  const formats = $derived(
    FORMATS.filter((entry) => !pickedStyle || pickedStyle.formats.includes(entry.value)),
  );
  const usualFormat = $derived(
    base
      ? ''
      : formats.some((entry) => entry.value === USUAL_FORMAT)
        ? USUAL_FORMAT
        : pickedStyle?.defaultFormat || USUAL_FORMAT,
  );
  const pictureFormat = $derived(
    formats.some((entry) => entry.value === pick.format) ? pick.format : usualFormat,
  );
  // The voice a film gets unless someone picks another: the AI voice when an API key reaches
  // one, else the user's own, which needs no key.
  const aiVoice = $derived(overview.setup.can.voice);
  const usualNarration = $derived((aiVoice ? 'ai' : 'own') as Narration);
  const narration = $derived(pick.narration || usualNarration);
  const written = $derived(topicLanguage(topic));
  const language = $derived(pick.language || written);
  // The languages by their names in the app's language, as a list is read.
  const languages = $derived(
    FILM_LANGUAGES.map((code) => ({ code, name: $format.language(code) })).sort((a, b) =>
      a.name.localeCompare(b.name, $locale),
    ),
  );
  // The agents that can take the prompt: those that are set up, else every one the app knows.
  const ready = $derived(overview.setup.agents.filter((agent) => agent.ready));
  const agents = $derived(
    $format.or((ready.length ? ready : overview.setup.agents).map((agent) => agent.title)),
  );
  // Off the search path the agent learns where the program is; on it, the prompt stays short.
  const program = $derived(overview.cli.onPath ? null : overview.cli.path);
  const prompt = $derived.by(() => {
    const details: string[] = [];
    if (![FIT, ASK, BASE].includes(style)) details.push($t('prompt.style', { name: style }));
    if (seconds) {
      // "about 45 seconds" below two minutes, whole minutes above when they come out even.
      const length =
        seconds >= 120 && seconds % 60 === 0
          ? $t('prompt.minutes', { count: seconds / 60 })
          : $t('prompt.seconds', { count: seconds });
      details.push($t('prompt.length', { length }));
    }
    if (pictureFormat) details.push($t('prompt.format', { format: pictureFormat }));
    details.push(
      language
        ? $t('prompt.language', { language: $format.language(language) })
        : $t('prompt.topicLanguage'),
    );
    const sentence = details.join(', ');
    const lines = [$t('prompt.about', { topic: topic.trim() || '…' })];
    if (base) lines.push($t('prompt.base', { name: base.name, path: base.path }));
    lines.push(`${sentence[0].toUpperCase()}${sentence.slice(1)}.`);
    const fitStyle = style === FIT;
    if (fitStyle && !seconds) lines.push($t('prompt.fitBoth'));
    else if (fitStyle) lines.push($t('prompt.fitStyle'));
    else if (!seconds) lines.push($t('prompt.fitLength'));
    if (style === ASK) lines.push($t('prompt.askStyle'));
    lines.push($t(`prompt.voice.${narration}`));
    if (program) lines.push($t('prompt.program', { path: program }));
    lines.push($t('prompt.review'));
    return lines.join('\n');
  });
</script>

<svelte:window onpagehide={keepBrief} />

<section class="home-section" aria-labelledby="new-title" bind:this={section}>
  <div class="home-heading">
    <h2 id="new-title">{$t('compose.title')}</h2>
    <p class="home-summary">{$t('compose.lead')}</p>
  </div>
  <div class="composer">
    <div class={['composer-field', { dictating }]}>
      <textarea
        rows="3"
        placeholder={$t('compose.placeholder')}
        aria-label={$t('compose.topicLabel')}
        readonly={dictating}
        bind:this={field}
        bind:value={topic}
        onblur={() => (caret = [field.selectionStart, field.selectionEnd])}></textarea>
      <Dictate available={overview.setup.can.dictate} oninsert={insert} bind:active={dictating} />
    </div>
    {#if base}<p class="composer-base">
        <Icon name="film" size={18} /><span>{$t('compose.base', { name: base.name })}</span><button
          class="text-link"
          onclick={() => baseFilm.set(null)}
        >
          {$t('compose.baseClear')}
        </button>
      </p>{/if}
    <div class="composer-options">
      <div class="composer-choice">
        <label for="film-style">{$t('field.style')}</label>
        {#if base}<select id="film-style" disabled>
            <option>{$t('choice.likeBase')}</option>
          </select>{:else}<select id="film-style" bind:value={pick.style}>
            <option value="">
              {defaultStyle
                ? $t('choice.yourDefault', { value: styleText(defaultStyle, $locale).title })
                : $t('choice.fit')}
            </option>
            {#if defaultStyle}<option value={FIT}>{$t('choice.fit')}</option>{/if}
            <option value={ASK}>{$t('choice.ask')}</option>
            {#each ['own', 'selection', 'other'] as group}
              {const options = $derived(groups[group as keyof typeof groups])}
              {#if options.length}
                <optgroup
                  label={$t(
                    group === 'own'
                      ? 'styles.own'
                      : group === 'selection'
                        ? 'styles.selection'
                        : 'styles.other',
                  )}
                >
                  {#each options as entry (entry.name)}
                    <option value={entry.name}>{styleText(entry, $locale).title}</option>
                  {/each}
                </optgroup>
              {/if}
            {/each}
          </select>{/if}
      </div>
      <div class="composer-choice">
        <label for="film-length">{$t('field.length')}</label>
        <LengthField id="film-length" empty={$t('choice.fit')} bind:text={lengthText} />
      </div>
      <div class="composer-choice">
        <label for="film-format">{$t('field.format')}</label>
        <select
          id="film-format"
          value={pictureFormat}
          onchange={(event) => (pick.format = event.currentTarget.value)}
        >
          {#if base}<option value="">{$t('choice.likeBase')}</option>{/if}
          {#each formats as entry (entry.value)}<option value={entry.value}>
              {$t(entry.label)}
            </option>{/each}
        </select>
      </div>
      <div class="composer-choice">
        <label for="film-language">{$t('field.language')}</label>
        <select id="film-language" bind:value={pick.language}>
          <option value="">
            {written
              ? $t('choice.topicLanguage', { language: $format.language(written) })
              : $t('choice.topicLanguageOpen')}
          </option>
          {#each languages as entry (entry.code)}<option value={entry.code}>
              {entry.name}
            </option>{/each}
        </select>
      </div>
      <div class="composer-choice">
        <label for="film-voice">{$t('field.voice')}</label>
        <select id="film-voice" bind:value={pick.narration}>
          <option value="">{$t(`choice.voice.${usualNarration}`)}</option>
          {#each NARRATIONS.filter((entry) => entry !== usualNarration) as entry (entry)}<option
              value={entry}
              disabled={entry === 'ai' && !aiVoice}
            >
              {$t(entry === 'ai' && !aiVoice ? 'choice.voice.aiNeedsKey' : `choice.voice.${entry}`)}
            </option>{/each}
        </select>
      </div>
    </div>
    <p class="composer-prompt-for" id="prompt-for">
      {overview.settings.manualSkills ? $t('manual.prompt') : $t('compose.promptFor', { agents })}
    </p>
    <div class="composer-prompt">
      <pre aria-label={$t('compose.promptLabel')} aria-describedby="prompt-for">{prompt}</pre>
      <button class="button primary" disabled={!topic.trim()} onclick={copyPrompt}>
        <Icon name={copied ? 'check' : 'copy'} />{$t(copied ? 'common.copied' : 'compose.copy')}
      </button>
    </div>
    {#if handedOver}<p class="composer-next" role="status">
        {$t(overview.settings.follow ? 'compose.next' : 'compose.nextList')}
      </p>{/if}
  </div>
</section>
