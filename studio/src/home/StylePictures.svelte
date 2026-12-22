<script lang="ts">
  import { t } from '../i18n';
  interface Props {
    sources: string[];
    title: string;
    children?: import('svelte').Snippet;
  }

  let { sources, title, children }: Props = $props();

  let failed = $state<string[]>([]);
  let shown = $state(0);
  const pictures = $derived(sources.filter((source) => !failed.includes(source)).slice(0, 3));
  $effect(() => {
    if (shown >= pictures.length) shown = 0;
  });
  const next = $derived($t('styles.next', { title, current: shown + 1, count: pictures.length }));
</script>

<div class="style-pictures">
  {#each pictures as source, index (source)}
    <img
      class={{ shown: index === shown }}
      src={source}
      alt={index === shown ? title : ''}
      loading="lazy"
      decoding="async"
      draggable="false"
      onerror={() => (failed = [...failed, source])}
    />
  {/each}
  {#if pictures.length > 1}
    <button aria-label={next} title={next} onclick={() => (shown = (shown + 1) % pictures.length)}>
      <span aria-hidden="true">
        {#each pictures as _, i}<i class={{ active: i === shown }}></i>{/each}
      </span>
    </button>
  {/if}
  {@render children?.()}
</div>

<style>
  img,
  button {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  img {
    object-fit: cover;
    opacity: 0;
    user-select: none;
  }
  img.shown {
    opacity: 1;
  }
  button {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding: 10px;
    background: transparent;
    border: 0;
    cursor: pointer;
  }
  button:focus-visible {
    outline: 3px solid white;
    outline-offset: -5px;
    box-shadow: inset 0 0 0 7px black;
  }
  span {
    display: flex;
    gap: 4px;
    background: rgb(0 0 0 / 65%);
    padding: 6px 8px;
    border-radius: 12px;
  }
  i {
    width: 6px;
    height: 6px;
    border-radius: 3px;
    background: rgb(255 255 255 / 54%);
  }
  i.active {
    width: 16px;
    background: white;
  }
  @media (prefers-reduced-motion: no-preference) {
    img.shown {
      transition: opacity 160ms ease-out;
    }
    i {
      transition: width 150ms ease-out;
    }
  }
</style>
