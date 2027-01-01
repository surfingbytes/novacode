// @vitest-environment jsdom

// node_modules
import { describe, it, expect } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';

// components
import SetupProfileStep from '@/components/setup/SetupProfileStep.vue';

// lib
import { themes } from '@/lib/themes';

function mountStep(props: Record<string, unknown> = {}): VueWrapper {
  return mount(SetupProfileStep, {
    props: {
      username: '',
      password: '',
      passwordConfirm: '',
      selectedThemeId: themes[0].id,
      profileError: '',
      bPasswordMismatch: false,
      bAccountCreated: false,
      ...props
    }
  });
}

describe('SetupProfileStep', () => {
  it('updates the credential models and submits on Enter', async () => {
    const wrapper = mountStep();
    const passwords = wrapper.findAll('input[autocomplete="new-password"]');

    await wrapper.get('input[placeholder="admin"]').setValue('alice');
    await passwords[0].setValue('secret-password');
    await passwords[1].setValue('secret-password');
    await passwords[1].trigger('keydown', { key: 'Enter' });

    expect(wrapper.emitted('update:username')).toEqual([['alice']]);
    expect(wrapper.emitted('update:password')).toEqual([['secret-password']]);
    expect(wrapper.emitted('update:passwordConfirm')).toEqual([['secret-password']]);
    expect(wrapper.emitted('submit')).toHaveLength(1);
  });

  it('shows validation and server errors', () => {
    const wrapper = mountStep({
      profileError: 'Username taken',
      passwordError: 'Password too short',
      bPasswordMismatch: true
    });

    expect(wrapper.get('[role="alert"]').text()).toBe('Username taken');
    expect(wrapper.text()).toContain('Password too short');
    expect(wrapper.text()).toContain('Passwords do not match');
    expect(wrapper.text()).not.toContain('Account created');
  });

  it('locks the fields once the account exists', () => {
    const wrapper = mountStep({ bAccountCreated: true });

    expect(wrapper.text()).toContain('Account created');
    expect(wrapper.findAll('input').every((input) => input.element.readOnly)).toBe(true);
  });

  it('emits the picked theme', async () => {
    const wrapper = mountStep();
    const buttons = wrapper.findAll('button');

    expect(buttons).toHaveLength(themes.length);
    await buttons[buttons.length - 1].trigger('click');

    expect(wrapper.emitted('selectTheme')).toEqual([[themes[themes.length - 1].id]]);
  });
});
