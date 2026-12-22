<script lang="ts">
  // Whether the coding agent may take pictures of the programs open on this computer: a row of
  // Setup, off until the user ticks it. The command line cannot give this permission, so this
  // box is where it is given.
  import { t } from '../i18n';
  import type { Overview } from '../types';
  import SetupItem from './SetupItem.svelte';
  import { allowCapture, busy } from './session';

  interface Props {
    overview: Overview;
  }

  let { overview }: Props = $props();

  const allowed = $derived(overview.settings.allowCapture);

  async function change(box: HTMLInputElement) {
    await allowCapture(box.checked);
    // Refused or failed, the box shows what is saved, not what was clicked.
    box.checked = overview.settings.allowCapture;
  }
</script>

<ul class="setup-list">
  <SetupItem title={$t('setup.capture.item')} done={allowed ? true : null}>
    <span>{$t('setup.capture.what')}</span>
    <label class="setup-check">
      <input
        type="checkbox"
        checked={allowed}
        disabled={$busy === 'settings'}
        onchange={(event) => change(event.currentTarget)}
      /><span>{$t('setup.capture.allow')}</span>
    </label>
    <span>{$t('setup.capture.note')}</span>
  </SetupItem>
</ul>
