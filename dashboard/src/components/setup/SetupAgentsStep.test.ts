// @vitest-environment jsdom

// node_modules
import { describe, it, expect } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';

// components
import SetupAgentsStep from '@/components/setup/SetupAgentsStep.vue';

// composables
import type { AgentAuthState, AuthAgent } from '@/composables/useAgentAuth';

function statusOf(authenticated: AuthAgent[] = []): Record<AuthAgent, AgentAuthState> {
  const entry = (agent: AuthAgent): AgentAuthState =>
    ({ authenticated: authenticated.includes(agent) }) as AgentAuthState;
  return {
    cursor: entry('cursor'),
    claude: entry('claude'),
    vibe: entry('vibe'),
    opencode: entry('opencode'),
    codex: entry('codex')
  };
}

function mountStep(props: Record<string, unknown> = {}): VueWrapper {
  return mount(SetupAgentsStep, {
    props: {
      status: statusOf(),
      isBusy: () => false,
      cursorAuthMessage: '',
      claudeAuthError: '',
      apiKeyErrors: { vibe: '', opencode: '', codex: '' },
      bClaudeAuthSuccess: false,
      bCanProceed: false,
      vibeApiKey: '',
      openCodeApiKey: '',
      codexApiKey: '',
      ...props
    }
  });
}

function buttonByText(wrapper: VueWrapper, text: string, index = 0) {
  return wrapper.findAll('button').filter((button) => button.text() === text)[index];
}

describe('SetupAgentsStep', () => {
  it('emits login requests and hints that an agent is still needed', async () => {
    const wrapper = mountStep();

    await buttonByText(wrapper, 'Login to Cursor').trigger('click');
    await buttonByText(wrapper, 'Login to Claude').trigger('click');

    expect(wrapper.emitted('cursorLogin')).toHaveLength(1);
    expect(wrapper.emitted('claudeLogin')).toHaveLength(1);
    expect(wrapper.text()).toContain('Connect at least one agent to continue');
  });

  it('keeps Save disabled for an empty key and emits the agent to save', async () => {
    const wrapper = mountStep({ codexApiKey: 'sk-test' });
    const saveButtons = wrapper.findAll('button').filter((button) => button.text() === 'Save');

    expect(saveButtons.map((button) => button.element.disabled)).toEqual([true, true, false]);

    await wrapper.get('input[placeholder="Mistral API key"]').setValue('key');
    expect(wrapper.emitted('update:vibeApiKey')).toEqual([['key']]);

    await saveButtons[2].trigger('click');
    await wrapper.get('input[placeholder="OpenAI API key"]').trigger('keydown', { key: 'Enter' });
    expect(wrapper.emitted('saveApiKey')).toEqual([['codex'], ['codex']]);
  });

  it('shows logout / remove actions for connected agents', async () => {
    const wrapper = mountStep({
      status: statusOf(['cursor', 'opencode']),
      apiKeyErrors: { vibe: 'Invalid key', opencode: '', codex: '' },
      bCanProceed: true
    });

    await buttonByText(wrapper, 'Logout').trigger('click');
    await buttonByText(wrapper, 'Remove key').trigger('click');

    expect(wrapper.emitted('cursorLogout')).toHaveLength(1);
    expect(wrapper.emitted('clearApiKey')).toEqual([['opencode']]);
    expect(wrapper.find('input[placeholder="OpenCode API key"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('Invalid key');
    expect(wrapper.text()).not.toContain('Connect at least one agent to continue');
  });
});
