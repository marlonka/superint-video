<script lang="ts">
  // A render shown while it runs: the frame being made, how far it is, and the film at the end.
  import Icon from './Icon.svelte';
  import { filmClock, format, t, type MessageKey } from './i18n';
  import type { LiveRender } from './types';

  interface Props {
    render: LiveRender;
    onclose: () => void;
    onopen: () => void;
  }

  let { render, onclose, onopen }: Props = $props();

  let shown = $state('');
  let shownFrame = $state<number | null>(null);
  let pinned = $state<number | null>(null);
  let strip = $state<HTMLElement>();
  let videoFailed = $state(false);
  let brokenThumbs = $state<Record<number, boolean>>({});

  const STOPPED: Record<string, MessageKey> = {
    lost: 'render.lost',
    cancelled: 'render.cancelled',
  };
  const STAGES: Record<string, MessageKey> = {
    Preparing: 'export.preparing',
    'Preparing browser': 'render.preparingBrowser',
    'Rendering frames': 'render.capturingFrames',
    'Finalizing video': 'render.finalizingVideo',
    'Mixing audio': 'render.mixingAudio',
    'Verifying output': 'render.verifyingOutput',
  };

  function showLatest(value: number, stamp: number) {
    const url = `/api/live/latest?frame=${value}&t=${stamp}`;
    const image = new Image();
    // Swap only when decoded, so the picture never flashes empty.
    image.onload = () => {
      if (shownFrame === null || value >= shownFrame) {
        shownFrame = value;
        shown = url;
      }
    };
    image.src = url;
  }
  function followStrip() {
    const element = strip;
    if (!element) return;
    const atEnd = element.scrollLeft + element.clientWidth >= element.scrollWidth - 140;
    if (atEnd) requestAnimationFrame(() => (element.scrollLeft = element.scrollWidth));
  }
  function markBrokenThumb(value: number) {
    brokenThumbs = { ...brokenThumbs, [value]: true };
  }
  const filmTime = (frame: number) => filmClock(frame / fps);
  /** A stretch of time in the units every language shares: "1 h 05 min", "12 min", "40 s". */
  function span(seconds: number) {
    const total = Math.max(0, Math.round(seconds));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    if (hours) return `${hours} h ${String(minutes).padStart(2, '0')} min`;
    return minutes ? `${minutes} min` : `${total} s`;
  }
  const running = $derived(render.status === 'running');
  const finished = $derived(render.status === 'completed');
  const share = $derived(render.total ? Math.min(1, render.completed / render.total) : 0);
  const fps = $derived(render.fps || 30);
  const stage = $derived(STAGES[render.stage] ? $t(STAGES[render.stage]) : render.stage);
  const latestFrame = $derived(render.latestFrame);
  const startedAt = $derived(render.startedAt);
  const finishedAt = $derived(render.finishedAt);
  const stripLength = $derived(render.strip.length);
  const visibleStrip = $derived(render.strip.filter((v) => !brokenThumbs[v]));

  $effect(() => {
    if (latestFrame != null) showLatest(latestFrame, startedAt);
  });
  $effect(() => {
    // Reset video playback error when a new finished render lands.
    void finishedAt;
    void startedAt;
    videoFailed = false;
  });
  // Measure before more thumbnails change the scroll width.
  $effect.pre(() => {
    if (stripLength) followStrip();
  });
  const picture = $derived(
    pinned !== null ? `/api/live/strip/${pinned}?t=${startedAt}` : shown,
  );
  const soundLevel = $derived(render.result?.audio?.integratedLufs);
  // Platforms play films at about -14 LUFS and turn louder ones down.
  const loudness = $derived(
    typeof soundLevel !== 'number'
      ? ''
      : $t(
          soundLevel > -13
            ? 'render.loudness.louder'
            : soundLevel < -15.5
              ? 'render.loudness.quieter'
              : 'render.loudness.right',
        ),
  );
  const progress = $derived({ done: render.completed, total: render.total });
</script>

<div class="render-live" aria-label={$t('render.label')}>
  <div class="render-picture">
    {#if finished && !videoFailed && pinned === null}
      <!-- svelte-ignore a11y_media_has_caption -->
      <video
        controls
        preload="metadata"
        poster={shown || undefined}
        src={`/api/live/video?t=${finishedAt ?? startedAt}`}
        onerror={() => (videoFailed = true)}
      ></video>
    {:else if picture}
      <img src={picture} alt={$t('render.frame', { frame: pinned ?? shownFrame ?? 0 })} />
      {#if pinned !== null}<button class="button render-back" onclick={() => (pinned = null)}>
          {$t('render.backToLive')}
        </button>{/if}
    {:else if finished}
      <div class="render-ready-empty">
        <Icon name="check" size={34} />
        <strong>{$t('state.filmReady')}</strong>
        <p class="field-note">{render.output}</p>
      </div>
    {:else}
      <div class="preview-loading">
        <span class="loader"></span><span>{stage}</span>
      </div>
    {/if}
  </div>

  <div class="render-info" role="status" aria-live="off">
    {#if running}
      <div class="render-headline">
        <strong>{$t('state.rendering', { percent: $format.percent(share) })}</strong>
        <span>{$t('render.frames', progress)}</span>
        <span>
          {$t('render.filmTime', {
            done: filmTime(render.completed),
            total: filmTime(render.total),
          })}
        </span>
        {#if share < 1 && render.framesPerSecond}<span>
            {$t('render.speed', { value: $format.number(render.framesPerSecond, 2) })}
          </span>{/if}
        {#if share < 1 && render.etaSeconds != null}<span class="render-eta">
            {$t('render.eta', {
              span: span(render.etaSeconds),
              time: $format.clock(render.updatedAt + render.etaSeconds * 1000),
            })}
          </span>{:else}<span class="render-eta">{stage}</span>{/if}
      </div>
      <progress max="1" value={share}></progress>
    {:else if finished}
      <div class="render-bar">
        <div class="render-meta">
          <div class="render-headline">
            <strong><Icon name="check" size={18} /> {$t('state.filmReady')}</strong>
            <span>{$t('render.minutes', { time: filmTime(render.total) })}</span>
            {#if render.finishedAt}<span>
                {$t('render.took', {
                  span: span((render.finishedAt - render.startedAt) / 1000),
                })}
              </span>{/if}
            {#if typeof soundLevel === 'number'}<span title={$t('render.loudnessHint')}>
                {$t('render.loudness', {
                  value: $format.number(soundLevel, 1),
                  verdict: loudness,
                })}
              </span>{/if}
          </div>
          <span class="render-path" title={render.output}>{render.output}</span>
          {#if videoFailed}<span class="field-note">{$t('render.cannotPlay')}</span>{/if}
        </div>
        <div class="render-actions">
          <button class="button primary" onclick={onopen}>
            <Icon name="external" />{$t('export.open')}
          </button>
          <button class="button" onclick={onclose}>{$t('render.backToTimeline')}</button>
        </div>
      </div>
    {:else}
      <div class="render-bar">
        <div class="render-meta">
          <div class="render-headline">
            <strong>{$t(STOPPED[render.status] ?? 'render.failed')}</strong>
            <span>{$t('render.stoppedAt', progress)}</span>
          </div>
          {#if render.status === 'lost'}<p class="field-note">{$t('render.lostNote')}</p>{/if}
          {#if render.error}<p class="render-error">{render.error}</p>{/if}
        </div>
        <div class="render-actions">
          <button class="button" onclick={onclose}>{$t('render.backToTimeline')}</button>
        </div>
      </div>
    {/if}
  </div>

  {#if visibleStrip.length}
    <div class="render-strip" bind:this={strip} aria-label={$t('render.strip')}>
      {#each visibleStrip as value (value)}
        <button
          class={{ chosen: pinned === value }}
          title={$t('render.filmTimeAt', { time: filmTime(value) })}
          onclick={() => (pinned = pinned === value ? null : value)}
        >
          <img
            loading="lazy"
            src={`/api/live/strip/${value}?t=${startedAt}`}
            alt={filmTime(value)}
            onerror={() => markBrokenThumb(value)}
          />
          <span class="render-thumb-time">{filmTime(value)}</span>
        </button>
      {/each}
    </div>
  {/if}
</div>
