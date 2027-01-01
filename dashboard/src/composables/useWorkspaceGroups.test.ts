// @vitest-environment jsdom
// node_modules
import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';

// composables
import { useWorkspaceGroups } from './useWorkspaceGroups';

// stores
import { useWorkspacesStore } from '@/stores/workspaces';

// types
import type { Session, Workspace } from '@/@types/index';

function workspaceFixture(overrides: Partial<Workspace> = {}): Workspace {
  return {
    id: 'w1',
    name: 'Workspace one',
    path: 'one',
    group: null,
    archived: false,
    isFavorite: false,
    ...overrides
  } as Workspace;
}

function sessionFixture(overrides: Partial<Session> = {}): Session {
  return {
    id: 's1',
    workspaceId: 'w1',
    name: 'Session one',
    archived: false,
    busy: false,
    ...overrides
  } as Session;
}

describe('useWorkspaceGroups', () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  it('sorts named groups by label and puts ungrouped workspaces last', () => {
    const store = useWorkspacesStore();
    store.workspaces = [
      workspaceFixture({ id: 'w1', group: null }),
      workspaceFixture({ id: 'w2', group: 'Zeta' }),
      workspaceFixture({ id: 'w3', group: ' alpha ' }),
      workspaceFixture({ id: 'w4', group: 'Zeta' }),
      workspaceFixture({ id: 'w5', group: '   ' })
    ];

    const { groupedWorkspaces } = useWorkspaceGroups();

    expect(
      groupedWorkspaces.value.map((section) => [
        section.groupLabel,
        section.workspaces.map((w) => w.id)
      ])
    ).toEqual([
      ['alpha', ['w3']],
      ['Zeta', ['w2', 'w4']],
      ['Ungrouped', ['w1', 'w5']]
    ]);
  });

  it('splits archived workspaces into their own grouped list and counts them', () => {
    const store = useWorkspacesStore();
    store.workspaces = [
      workspaceFixture({ id: 'w1', group: 'A' }),
      workspaceFixture({ id: 'w2', group: 'A', archived: true }),
      workspaceFixture({ id: 'w3', archived: true })
    ];

    const { groupedWorkspaces, groupedArchivedWorkspaces, archivedCount } = useWorkspaceGroups();

    expect(groupedWorkspaces.value).toEqual([
      { groupLabel: 'A', workspaces: [store.workspaces[0]] }
    ]);
    expect(groupedArchivedWorkspaces.value.map((section) => section.groupLabel)).toEqual([
      'A',
      'Ungrouped'
    ]);
    expect(archivedCount.value).toBe(2);
  });

  it('reports a workspace as busy only for a running, non-archived session', () => {
    const store = useWorkspacesStore();
    store.allSessions = [
      sessionFixture({ id: 's1', workspaceId: 'w1', busy: true }),
      sessionFixture({ id: 's2', workspaceId: 'w2', busy: true, archived: true }),
      sessionFixture({ id: 's3', workspaceId: 'w3', busy: false })
    ];

    const { workspaceHasBusySession } = useWorkspaceGroups();

    expect(workspaceHasBusySession('w1')).toBe(true);
    expect(workspaceHasBusySession('w2')).toBe(false);
    expect(workspaceHasBusySession('w3')).toBe(false);
  });
});
