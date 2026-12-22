<script lang="ts">
  import Icon from '../Icon.svelte';
  import { t } from '../i18n';
  import { unfold } from '../motion';
  import type { Overview } from '../types';
  import { announce, busy, call, copyText, fail, run, saveSettings } from './session';
  import SetupItem from './SetupItem.svelte';

  interface Props {
    overview: Overview;
  }

  let { overview }: Props = $props();
  let open = $state(false);
  let file = $state('');
  const confirmed = $derived(overview.settings.manualSkills);
  const current = $derived(confirmed === overview.version);

  function download() {
    void run('export-skills', async () => {
      const result = await call<{ file: string }>('/api/app/skills/export');
      file = result.file;
      announce($t('manual.saved', { file: file.split(/[\\/]/).pop() || file }));
    });
  }

  async function copyTask() {
    const task = $t('manual.task', { file, cli: overview.cli.path || 'superint-video' });
    if (!(await copyText(task, $t('setup.tool.taskCopied')))) fail($t('common.copyBlocked'));
  }
</script>

<SetupItem title={$t('manual.title')} done={confirmed ? current : null}>
  <span>
    {confirmed
      ? $t(current ? 'manual.ready' : 'manual.older', { version: confirmed })
      : $t('manual.why')}
  </span>
  {#snippet action()}
    <button
      class="button"
      aria-expanded={open}
      aria-controls="manual-skills"
      onclick={() => (open = !open)}
    >
      {$t(confirmed && !current ? 'setup.agent.update' : 'manual.toggle')}<Icon
        name={open ? 'minus' : 'plus'}
      />
    </button>
  {/snippet}
  {#snippet below()}
    {#if open}
      <div class="manual-skills" id="manual-skills" transition:unfold>
        <div class="manual-actions">
          <button class="button" disabled={$busy === 'export-skills'} onclick={download}>
            <Icon name="download" size={16} />{$t('manual.download')}
          </button>
          {#if file}<button class="text-link" onclick={copyTask}>{$t('manual.copy')}</button>{/if}
        </div>
        <ol>
          <li>{$t('manual.unpack')}</li>
          <li>{$t('manual.hermes')} <code>~/.hermes/skills/</code></li>
          <li>{$t('manual.check')} <code>superint-video doctor <span>--json</span></code></li>
        </ol>
        <div class="manual-actions">
          {#if !current}
            <button
              class="button"
              disabled={!!$busy}
              onclick={() => saveSettings({ manualSkills: overview.version })}
            >
              {$t('manual.confirm', { version: overview.version })}
            </button>
          {/if}
          {#if confirmed}
            <button
              class="text-link"
              disabled={!!$busy}
              onclick={() => saveSettings({ manualSkills: null })}
            >
              {$t('manual.forget')}
            </button>
          {/if}
        </div>
      </div>
    {/if}
  {/snippet}
</SetupItem>

<style>
  .manual-skills {
    grid-column: 2 / -1;
    display: grid;
    gap: 14px;
    font-size: 15px;
    line-height: 1.5;
    color: var(--secondary);
    overflow-wrap: anywhere;
  }
  .manual-actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px 18px;
  }
  ol {
    display: grid;
    gap: 6px;
    margin: 0;
    padding-left: 1.3em;
  }
  code span {
    white-space: nowrap;
  }
  .manual-actions .button {
    white-space: normal;
    height: auto;
    min-height: 40px;
  }
  code {
    color: var(--text);
    font-size: 0.93em;
  }
</style>
