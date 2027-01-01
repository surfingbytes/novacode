// @vitest-environment jsdom

// node_modules
import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';

// components
import WorkspaceCard from '@/components/workspace/WorkspaceCard.vue';

// types
import type { Workspace } from '@/@types/index';

function workspaceFixture(overrides: Partial<Workspace> = {}): Workspace {
  return {
    id: 'w1',
    name: 'Workspace one',
    path: 'one',
    group: null,
    color: null,
    defaultAgentType: null,
    archived: false,
    isFavorite: false,
    ...overrides
  } as Workspace;
}

function mountCard(workspace: Workspace, props: { bBusy?: boolean; bArchiving?: boolean } = {}) {
  return mount(WorkspaceCard, { props: { workspace, displayPath: 'projects/one', ...props } });
}

describe('WorkspaceCard', () => {
  it('renders an active card with its actions and emits them without opening the workspace', async () => {
    const wrapper = mountCard(
      workspaceFixture({ defaultAgentType: 'cursor-agent', isFavorite: true }),
      { bBusy: true }
    );

    expect(wrapper.classes()).toEqual(['ws-card', 'nc-row-hover']);
    expect(wrapper.attributes('role')).toBe('link');
    expect(wrapper.find('.ws-card__name').text()).toBe('Workspace one');
    expect(wrapper.find('.ws-card__path').text()).toBe('projects/one');
    expect(wrapper.find('.nc-status-dot.busy').exists()).toBe(true);
    expect(wrapper.find('.nc-chip').text()).toBe('cursor');
    expect(wrapper.find('.nc-chip').classes()).toContain('agent-cursor');

    const favorite = wrapper.get('button[aria-label="Remove favorite"]');
    expect(favorite.attributes('aria-pressed')).toBe('true');
    await favorite.trigger('click');
    await wrapper.get('button[aria-label="Edit"]').trigger('click');
    await wrapper.get('button[aria-label="Archive"]').trigger('click');
    await wrapper.get('button[aria-label="Delete"]').trigger('click');
    await wrapper.get('button[title="New session"]').trigger('click');

    expect(wrapper.emitted('toggleFavorite')).toHaveLength(1);
    expect(wrapper.emitted('edit')).toHaveLength(1);
    expect(wrapper.emitted('archive')).toEqual([[true]]);
    expect(wrapper.emitted('delete')).toHaveLength(1);
    expect(wrapper.emitted('newSession')).toHaveLength(1);
    expect(wrapper.emitted('open')).toBeUndefined();
  });

  it('opens on click, on Enter and forwards the context menu event', async () => {
    const wrapper = mountCard(workspaceFixture());

    await wrapper.trigger('click');
    await wrapper.trigger('keydown', { key: 'Enter' });
    await wrapper.trigger('contextmenu');

    expect(wrapper.emitted('open')).toHaveLength(2);
    expect(wrapper.emitted('contextMenu')?.[0][0]).toBeInstanceOf(MouseEvent);
  });

  it('renders the reduced archived card with unarchive and delete only', async () => {
    const wrapper = mountCard(workspaceFixture({ archived: true, defaultAgentType: 'claude' }), {
      bBusy: true
    });

    expect(wrapper.classes()).toEqual(['ws-card']);
    expect(wrapper.findAll('button').map((button) => button.attributes('aria-label'))).toEqual([
      'Unarchive',
      'Delete'
    ]);
    expect(wrapper.find('.ws-card__bottom').exists()).toBe(false);
    expect(wrapper.find('.nc-status-dot').exists()).toBe(false);

    await wrapper.get('button[aria-label="Unarchive"]').trigger('click');
    expect(wrapper.emitted('archive')).toEqual([[false]]);
  });

  it('disables the archive button and shows a spinner while archiving', () => {
    const wrapper = mountCard(workspaceFixture(), { bArchiving: true });

    const archive = wrapper.get('button[aria-label="Archive"]');
    expect(archive.attributes('disabled')).toBeDefined();
    expect(archive.find('.ws-btn-spinner').exists()).toBe(true);
  });
});
