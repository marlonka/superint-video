<script lang="ts">
  // One thing Setup looks at: whether it is there, what it is for, and the one action it needs.
  // Every item has the same three columns, so marks, names and buttons line up down the page.
  import Icon from '../Icon.svelte';
  import { t } from '../i18n';
  import { settle } from '../motion';

  interface Props {
    title: string;
    /** Null: nothing to get done here, so no mark. */
    done: boolean | null;
    children?: import('svelte').Snippet;
    action?: import('svelte').Snippet;
    below?: import('svelte').Snippet;
  }

  let { title, done, children, action, below }: Props = $props();
</script>

<li class={['setup-item', { done: done === true }]}>
  <span class={['setup-mark', { blank: done === null }]} aria-hidden="true">
    {#if done}<span in:settle><Icon name="check" size={14} /></span>{/if}
  </span>
  <div class="setup-text">
    <strong>
      {title}{#if done !== null}<span class="sr-only">
          : {$t(done ? 'setup.done' : 'setup.todo')}
        </span>{/if}
    </strong>
    {@render children?.()}
  </div>
  <div class="setup-action">{@render action?.()}</div>
  {@render below?.()}
</li>
