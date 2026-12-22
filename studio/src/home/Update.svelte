<script lang="ts">
  import { tick } from 'svelte';
  import Icon from '../Icon.svelte';
  import { filmClock, format, t, type MessageKey } from '../i18n';
  import type { Overview } from '../types';
  import {
    busy,
    checkUpdate,
    installUpdate,
    problem,
    reachable,
    refresh,
    reveal,
    skipUpdate,
    updateFailure,
    updateOpen,
  } from './session';

  interface Props {
    overview: Overview;
    overdue: boolean;
  }

  let { overview, overdue }: Props = $props();

  const HINTS: Record<Overview['update']['kind'], MessageKey> = {
    installed: 'update.hint.installed',
    portable: 'update.hint.portable',
    dev: 'update.hint.dev',
    mac: 'update.hint.mac',
  };

  let now = $state(Date.now());
  let title = $state<HTMLElement>();
  let wasRunning = false;
  let elapsed = $state(0);
  function clock(_node: HTMLElement) {
    const start = Date.now();
    elapsed = 0;
    const timer = setInterval(() => (elapsed = (Date.now() - start) / 1000), 1000);
    return () => clearInterval(timer);
  }

  function modal(node: HTMLDialogElement) {
    now = Date.now();
    const previous = document.activeElement;
    node.showModal();
    node.querySelector<HTMLElement>('#update-title')?.focus();
    return () => {
      node.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
      else document.querySelector<HTMLElement>('.app-version')?.focus();
    };
  }
  function close() {
    updateOpen.set(false);
  }
  async function skip(version: string) {
    if (await skipUpdate(version)) close();
  }
  const update = $derived(overview.update);
  const available = $derived(update.available);
  const progress = $derived(update.progress);
  const offer = $derived(!!available && !available.skipped && !progress);
  const failed = $derived(update.outcome?.status === 'failed' ? update.outcome : null);
  const version = $derived(progress?.version ?? available?.version);
  const blocking = $derived(update.busy.find((film) => film.what === 'render') ?? update.busy[0]);
  const share = $derived(
    progress?.phase === 'downloading' && progress.total && $reachable
      ? Math.min(1, (progress.received ?? 0) / progress.total)
      : null,
  );
  const percent = $derived(share === null ? '' : $format.percent(Math.floor(share * 100) / 100));
  const phaseLabel = $derived(
    overdue
      ? $t('update.delayed')
      : !$reachable
        ? $t('update.restarting')
        : $t(`update.${progress?.phase ?? 'preparing'}`),
  );
  const published = $derived(available?.publishedAt ? Date.parse(available.publishedAt) : NaN);
  $effect(() => {
    if (wasRunning && !progress && update.outcome?.status === 'updated') close();
    if (wasRunning !== !!progress && $updateOpen) void tick().then(() => title?.focus());
    wasRunning = !!progress;
  });
</script>

{#if progress || offer}
  <button
    class={['button primary update-button', { available: offer, running: !!progress && !overdue }]}
    title={progress ? phaseLabel : $t('update.buttonTitle', { version: version ?? '' })}
    aria-haspopup="dialog"
    aria-expanded={$updateOpen}
    onclick={() => updateOpen.set(true)}
  >
    <Icon name={progress ? 'refresh' : 'update'} />
    <span>
      {progress
        ? percent
          ? $t('update.percent', { percent })
          : phaseLabel
        : $t('update.button', { version: version ?? '' })}
    </span>
  </button>
{/if}

{#if $updateOpen}
  <dialog
    class="update-panel"
    aria-labelledby="update-title"
    {@attach modal}
    oncancel={close}
    onclick={(event) => {
      const panel = event.currentTarget;
      if (event.target !== panel) return;
      const rect = panel.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        close();
    }}
  >
    <header class="update-head">
      <div>
        <h2 id="update-title" tabindex="-1" bind:this={title}>
          {version ? $t('update.title', { version }) : $t('update.dialog')}
        </h2>
        {#if !progress && available}
          <p class="update-meta">
            {#if Number.isFinite(published)}{$t('update.published', {
                date: $format.date(published),
              })}{/if}
            {#if available.size && update.canInstall}{Number.isFinite(published)
                ? ' · '
                : ''}{$format.number(available.size / 1e6, 1)} MB{/if}
          </p>
        {/if}
      </div>
      <button
        class="icon-button"
        aria-label={$t(progress ? 'update.hide' : 'common.close')}
        onclick={close}
      >
        <Icon name="close" />
      </button>
    </header>

    {#if progress}
      <div class="update-progress" {@attach clock}>
        <div class="update-readout">
          <strong role="status">{phaseLabel}</strong>
          {#if percent}<span>{percent}</span>
          {:else if elapsed >= 1 && !overdue}<span class="update-meta" aria-hidden="true">
              {filmClock(elapsed)}
            </span>{/if}
        </div>
        {#if overdue}
          <p role="alert">{$t('update.reopen')}</p>
          <button class="button" onclick={() => refresh()}>
            <Icon name="refresh" />{$t('update.reconnect')}
          </button>
        {:else}
          <div
            class={['update-track', { indeterminate: share === null }]}
            role="progressbar"
            aria-label={phaseLabel}
            aria-valuenow={share === null ? undefined : Math.floor(share * 100)}
          >
            <span style:transform={share === null ? undefined : `scaleX(${share})`}></span>
          </div>
          <p class="update-meta">
            {#if share !== null && progress.total}
              {$t('update.bytes', {
                received: $format.number((progress.received ?? 0) / 1e6, 1),
                total: $format.number(progress.total / 1e6, 1),
              })}
            {:else}
              {$t('update.wait')}
            {/if}
          </p>
        {/if}
      </div>
    {:else}
      {#if $problem || !$reachable}
        <p class="update-error" role="alert">{$reachable ? $problem : $t('common.unreachable')}</p>
      {:else if failed}
        <p class="update-error" role="alert">
          {$t(updateFailure(failed.reason), { version: failed.version })}
        </p>
      {/if}
      {#if available}
        <div class="update-body">
          {#if available.notes.length}
            <div class="update-notes">
              {#each available.notes as note, index (index)}
                {#if note.kind === 'heading'}<h3>{note.text}</h3>
                {:else if note.kind === 'item'}<p class="update-item">{note.text}</p>
                {:else}<p>{note.text}</p>{/if}
              {/each}
            </div>
          {/if}
          <a class="text-link update-all" href={available.url} target="_blank" rel="noreferrer">
            {$t(available.failed ? 'update.downloadInstaller' : 'update.allChanges')}<Icon
              name="external"
              size={16}
            />
          </a>
          {#if failed?.log}<button
              class="text-link update-all"
              onclick={() => reveal('/api/app/reveal/update')}
            >
              {$t('update.showLog')}
            </button>{/if}
        </div>
        <div class="update-foot">
          {#if update.canInstall && blocking}
            <p class="update-busy">
              {$t(blocking.what === 'render' ? 'update.busyRender' : 'update.busyRunning', {
                name: blocking.name,
              })}
            </p>
          {:else}
            <p class="update-hint">{$t(HINTS[update.kind])}</p>
          {/if}
          <div class="update-actions">
            {#if update.canInstall}
              <button
                class="button primary"
                disabled={!!blocking || !!$busy || !$reachable}
                onclick={() => available && installUpdate(available.version)}
              >
                {$t(available.failed ? 'common.retry' : 'update.install')}
              </button>
            {:else}
              <a
                class="button primary"
                href={available.url}
                target="_blank"
                rel="noreferrer"
                onclick={close}
              >
                <Icon name="download" />{$t('update.download')}
              </a>
            {/if}
            {#if !available.skipped}
              <button
                class="text-link"
                disabled={!!$busy || !$reachable}
                onclick={() => available && skip(available.version)}
              >
                {$t('update.skip')}
              </button>
            {/if}
          </div>
        </div>
      {:else}
        <p>
          {update.checkedAt
            ? $t('update.current', { version: update.current })
            : $t('setup.updates.version', { version: update.current })}
        </p>
        <p class="update-meta">
          {update.checkedAt
            ? $t('update.checked', { when: $format.ago(update.checkedAt, now) })
            : $t('update.neverChecked')}
          {#if !update.checks}{$t('update.off')}{/if}
        </p>
        <div class="update-actions">
          <button
            class="button"
            disabled={!!$busy}
            onclick={() => checkUpdate().then(() => (now = Date.now()))}
          >
            <Icon name="refresh" />{$busy === 'update-check'
              ? $t('update.checking')
              : $t('update.checkNow')}
          </button>
        </div>
      {/if}
    {/if}
  </dialog>
{/if}
