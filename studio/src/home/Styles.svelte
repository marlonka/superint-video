<script lang="ts">
  // The styles a film can take: what each looks like, which one is the default, and copies,
  // exports and imports of them. The first place belongs to a style of one's own: made from
  // pictures the user likes, or from a film in the list below.
  import { tick } from 'svelte';
  import Icon from '../Icon.svelte';
  import MoreMenu from '../MoreMenu.svelte';
  import { format, lengthLabel, locale, t } from '../i18n';
  import type { Film, Overview, Style } from '../types';
  import { styleGroups, styleText } from './choices';
  import {
    announce,
    busy,
    call,
    fail,
    patch,
    reveal,
    run,
    saveSettings,
    styleFilm,
  } from './session';
  import StyleMaker from './StyleMaker.svelte';
  import StylePictures from './StylePictures.svelte';

  interface Props {
    overview: Overview;
  }

  let { overview }: Props = $props();

  /** The largest style file the app takes. */
  const MOST_STYLE_BYTES = 256 * 1024 * 1024;

  /** The style a copy is being named for. */
  let copying = $state('');
  let copyName = $state('');
  let picker: HTMLInputElement;
  /** A style file the user picked and has not confirmed yet. */
  let incoming = $state<File | null>(null);
  /** The form that makes a style is open: from pictures, or from the film named here. */
  let making = $state(false);
  let makingFrom = $state<Film | null>(null);
  /** Pictures dropped on the card, on their way into the form. */
  let dropped = $state<File[]>([]);
  /** Pictures are being dragged over the card. */
  let over = $state(false);
  /** The style that was just made stands first among the user's own. */
  let fresh = $state('');
  let section: HTMLElement;
  let opener = $state<HTMLButtonElement>();

  /** The creation card replaces the built-in blank style unless it is the default.
   * A personal style with that name still gets its own card. */
  const NEUTRAL = 'blank';

  let all = $state(false);
  let search = $state('');

  function openMaker(film: Film | null = null, files: File[] = []) {
    // One form at a time: a second wish replaces the first only while nothing is being made.
    if (making) {
      section.querySelector('.style-maker')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    makingFrom = film;
    dropped = files;
    making = true;
  }
  async function closeMaker() {
    making = false;
    makingFrom = null;
    dropped = [];
    await tick();
    opener?.focus({ preventScroll: true });
  }
  /** The new style takes the first place; its button gets the focus, so it is in view. */
  async function made(name: string) {
    search = '';
    fresh = name;
    making = false;
    makingFrom = null;
    dropped = [];
    await tick();
    const card = section.querySelector<HTMLElement>(`[data-style="${name}"]`);
    card?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    card?.querySelector<HTMLButtonElement>('.style-actions > .button')?.focus({
      preventScroll: true,
    });
  }
  function dropOnCard(event: DragEvent) {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    over = false;
    openMaker(null, [...event.dataTransfer.files]);
  }

  /** The pictures made for a style's card, else its first references. */
  function pictures(style: Style) {
    const [folder, files] = style.preview.length
      ? ['preview', style.preview]
      : ['reference', style.references];
    // Lead with a working scene where the cover only shows the title.
    const lead =
      !style.own &&
      style.preview.length > 1 &&
      [
        'flat-explainer',
        'archive-lighttable',
        'launch',
        'silkscreen-poster',
        'pixel-diorama',
      ].includes(style.name);
    const orderedFiles = lead ? [files[1], files[0], ...files.slice(2)] : files;
    return orderedFiles.map(
      (file) => `/api/app/styles/${style.name}/${folder}/${encodeURIComponent(file)}`,
    );
  }
  function facts(style: Style) {
    return [
      style.formats.join(', '),
      $t('style.about', { length: lengthLabel(style.seconds) }),
      $format.language(style.language),
      style.voice ? $t('style.voice', { name: style.voice }) : '',
      style.music ? $t('style.music') : '',
      style.own ? $t('style.yours') : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  function toggleDefault(style: Style, chosen: boolean) {
    void saveSettings(
      { preset: chosen ? null : style.name },
      chosen
        ? $t('style.defaultCleared')
        : $t('style.defaultSet', { name: styleText(style, $locale).title }),
    );
  }
  function makeCopy(style: Style) {
    const name = copyName.trim().toLowerCase();
    if (!name) return;
    void run('copy-style', async () => {
      const result = await call<{ styles: Style[] }>('/api/app/styles', 'POST', {
        from: style.name,
        name,
      });
      copying = '';
      copyName = '';
      search = '';
      fresh = name;
      patch({ styles: result.styles });
      announce($t('style.created', { name }));
    });
  }
  function startCopy(style: Style) {
    copying = style.name;
    copyName = `${style.name}-mine`;
  }
  function exportStyle(style: Style) {
    void run('export-style', async () => {
      const result = await call<{ file: string }>(`/api/app/styles/${style.name}/export`);
      announce($t('style.exported', { file: result.file.split(/[\\/]/).pop() || result.file }));
    });
  }
  function pick(event: Event & { currentTarget: HTMLInputElement }) {
    const file = event.currentTarget.files?.[0] ?? null;
    // The same file can be picked again after a cancel.
    event.currentTarget.value = '';
    if (file && file.size > MOST_STYLE_BYTES) fail($t('style.import.tooLarge'));
    else incoming = file;
  }
  function importStyle() {
    const file = incoming;
    if (!file) return;
    void run('import-style', async () => {
      const result = await call<{ title: string; styles: Style[] }>(
        '/api/app/styles/import',
        'POST',
        file,
      ).catch((cause) => {
        throw new Error(
          $t('style.import.failed', {
            file: file.name,
            detail: cause instanceof Error ? cause.message : String(cause),
          }),
        );
      });
      incoming = null;
      search = '';
      patch({ styles: result.styles });
      announce($t('style.imported', { name: result.title }));
    });
  }
  function onKey(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    if (copying) copying = '';
    else if (incoming) incoming = null;
    else return;
    event.stopPropagation();
  }
  const settings = $derived(overview.settings);
  const groups = $derived(
    styleGroups(
      overview.styles.filter((s) => s.own || s.name !== NEUTRAL || settings.preset === NEUTRAL),
      settings.preset,
    ),
  );
  const query = $derived(search.trim().toLowerCase());
  const ordered = $derived(
    [
      ...groups.own.slice().sort((a, b) => Number(b.name === fresh) - Number(a.name === fresh)),
      ...groups.selection,
      ...(all || query ? groups.other : []),
    ].filter((s) => {
      const { title, description } = styleText(s, $locale);
      return (
        !query || [s.name, title, description].some((text) => text.toLowerCase().includes(query))
      );
    }),
  );
  // A film chosen in the films' menu opens the form for it, once.
  $effect(() => {
    if ($styleFilm) {
      const film = overview.films.find((entry) => entry.id === $styleFilm?.id && entry.exists);
      styleFilm.set(null);
      if (film) openMaker(film);
    }
  });
</script>

<svelte:window onkeydowncapture={onKey} />

<section class="home-section" aria-labelledby="styles-title" bind:this={section}>
  <div class="home-heading">
    <h2 id="styles-title">{$t('styles.title')}</h2>
    <p class="home-summary">{$t('styles.lead')}</p>
    <span class="home-heading-actions">
      <button class="button quiet" onclick={() => reveal('/api/app/reveal/styles')}>
        <Icon name="folder" />{$t('styles.folder')}
      </button><button class="button quiet" onclick={() => picker.click()}>
        <Icon name="import" />{$t('style.import')}
      </button>
    </span>
    <input type="file" accept=".zip,application/zip" hidden bind:this={picker} onchange={pick} />
  </div>
  {#if incoming}
    <div class="style-import" role="group" aria-labelledby="style-import-title">
      <p>
        <strong id="style-import-title">{$t('style.import.ask', { file: incoming.name })}</strong>
        {$t('style.import.trust')}
      </p>
      <button class="button" disabled={$busy === 'import-style'} onclick={importStyle}>
        {$t('style.import.confirm')}
      </button>
      <button class="button quiet" onclick={() => (incoming = null)}>{$t('common.cancel')}</button>
    </div>
  {/if}
  {#if making}
    {#key makingFrom?.id}
      <StyleMaker {overview} film={makingFrom} first={dropped} onclose={closeMaker} ondone={made} />
    {/key}
  {/if}
  <div class="style-filter">
    <input
      type="search"
      aria-label={$t('styles.search')}
      placeholder={$t('styles.search')}
      bind:value={search}
    />
    {#if query}
      <span role="status">{$t('styles.results', { count: ordered.length })}</span>
      <button class="text-link" onclick={() => (search = '')}>{$t('styles.clear')}</button>
    {:else if groups.other.length}
      <button
        class="text-link"
        aria-expanded={all}
        aria-controls="style-grid"
        onclick={() => (all = !all)}
      >
        {$t(all ? 'styles.less' : 'styles.more', {
          count: ordered.length + (all ? 0 : groups.other.length),
        })}
      </button>
    {/if}
  </div>
  <ul class="style-grid" id="style-grid">
    {#if !making && !query}
      <li
        class={['style style-new', { over }]}
        ondragover={(event) => {
          if (!event.dataTransfer?.types.includes('Files')) return;
          event.preventDefault();
          over = true;
        }}
        ondragleave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) over = false;
        }}
        ondrop={dropOnCard}
      >
        <button class="style-pictures" tabindex="-1" aria-hidden="true" onclick={() => openMaker()}>
          <Icon name="plus" size={28} />
        </button>
        <strong class="style-title">{$t('style.new.title')}</strong>
        <p class="style-description">{$t('style.new.card')}</p>
        <span class="style-facts">{$t('style.new.drop')}</span>
        <div class="style-actions">
          <button class="button" bind:this={opener} onclick={() => openMaker()}>
            {$t('style.new.open')}
          </button>
        </div>
      </li>
    {/if}
    {#each ordered as style (style.name)}
      {const chosen = $derived(settings.preset === style.name)}
      {const text = $derived(styleText(style, $locale))}
      {const sources = $derived(pictures(style))}
      <li class={['style', { chosen }]} data-style={style.name}>
        <StylePictures {sources} title={text.title}>
          {#if !sources.length}<button
              class="text-link"
              onclick={() => reveal(`/api/app/styles/${style.name}/reveal`)}
            >
              {$t('style.menu.references')}
            </button>{/if}
        </StylePictures>
        <strong class="style-title">{text.title}</strong>
        <p class="style-description">{text.description}</p>
        <span class="style-facts">{facts(style)}</span>
        {#if copying === style.name}
          <form
            class="style-actions"
            onsubmit={(event) => {
              event.preventDefault();
              makeCopy(style);
            }}
          >
            <!-- svelte-ignore a11y_autofocus -->
            <input
              type="text"
              autofocus
              placeholder={$t('style.copyPlaceholder')}
              aria-label={$t('style.copyLabel')}
              title={$t('style.copyLabel')}
              pattern="[a-z0-9][a-z0-9-]*"
              maxlength="40"
              bind:value={copyName}
            />
            <button
              class="button"
              type="submit"
              disabled={!copyName.trim() || $busy === 'copy-style'}
            >
              {$t('style.create')}
            </button>
            <button class="button quiet" type="button" onclick={() => (copying = '')}>
              {$t('common.cancel')}
            </button>
          </form>
        {:else}
          <div class="style-actions">
            <button
              class="button"
              aria-pressed={chosen}
              disabled={$busy === 'settings'}
              onclick={() => toggleDefault(style, chosen)}
            >
              {#if chosen}<Icon name="check" />{$t('style.isDefault')}{:else}{$t(
                  'style.makeDefault',
                )}{/if}
            </button>
            <MoreMenu place="style-more" label={$t('menu.moreFor', { name: text.title })}>
              <button
                role="menuitem"
                onclick={() => void reveal(`/api/app/styles/${style.name}/reveal`)}
              >
                <Icon name="folder" />{$t('style.menu.references')}
              </button>
              <button role="menuitem" onclick={() => startCopy(style)}>
                <Icon name="duplicate" />{$t('style.menu.copy')}
              </button>
              <button
                role="menuitem"
                disabled={$busy === 'export-style'}
                onclick={() => exportStyle(style)}
              >
                <Icon name="export" />{$t('style.menu.export')}
              </button>
            </MoreMenu>
          </div>
        {/if}
      </li>
    {/each}
  </ul>
</section>
