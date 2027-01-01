// @vitest-environment jsdom
// node_modules
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';

// composables
import { useWorkspaceListActions } from './useWorkspaceListActions';

// stores
import { useToastStore } from '@/stores/toasts';
import { useWorkspacesStore } from '@/stores/workspaces';

// types
import type { Workspace } from '@/@types/index';
import { MAX_FAVORITE_WORKSPACES } from '@/@types/index';

const { notifyApiErrorMock } = vi.hoisted(() => ({ notifyApiErrorMock: vi.fn() }));

vi.mock('@/lib/notifyApiError', () => ({ notifyApiError: notifyApiErrorMock }));

function workspaceFixture(overrides: Partial<Workspace> = {}): Workspace {
  return {
    id: 'w1',
    name: 'Workspace one',
    path: 'one',
    group: null,
    tags: null,
    archived: false,
    isFavorite: false,
    ...overrides
  } as Workspace;
}

const savePayload = {
  name: 'New',
  path: 'new',
  group: null,
  gitUserName: null,
  gitUserEmail: null,
  color: null,
  defaultAgentType: null,
  tags: null
};

describe('useWorkspaceListActions', () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('suggests groups from workspaces plus groups created in the modal', () => {
    const store = useWorkspacesStore();
    store.workspaces = [
      workspaceFixture({ id: 'w1', group: ' beta ' }),
      workspaceFixture({ id: 'w2', group: 'beta' }),
      workspaceFixture({ id: 'w3', group: '' })
    ];
    const actions = useWorkspaceListActions();

    actions.handleCreateGroup('alpha');

    expect(actions.existingGroups.value).toEqual(['alpha', 'beta']);
  });

  it('suggests tags of the other workspaces while editing one', () => {
    const store = useWorkspacesStore();
    const edited = workspaceFixture({ id: 'w1', tags: ['own'] });
    store.workspaces = [edited, workspaceFixture({ id: 'w2', tags: [' web ', 'api', 'web'] })];
    const actions = useWorkspaceListActions();

    expect(actions.existingTags.value).toEqual(['api', 'own', 'web']);
    actions.openEditWorkspace(edited);
    expect(actions.existingTags.value).toEqual(['api', 'web']);
  });

  it('creates a workspace, closes the modal and toasts', async () => {
    const store = useWorkspacesStore();
    const createWorkspace = vi
      .spyOn(store, 'createWorkspace')
      .mockResolvedValue(workspaceFixture());
    const success = vi.spyOn(useToastStore(), 'success');
    const actions = useWorkspaceListActions();

    actions.openCreateWorkspace();
    await actions.handleSaveWorkspace(savePayload);

    expect(createWorkspace).toHaveBeenCalledWith(savePayload);
    expect(actions.bShowWorkspaceModal.value).toBe(false);
    expect(actions.bSavingWorkspace.value).toBe(false);
    expect(success).toHaveBeenCalledWith('Workspace created');
  });

  it('keeps the modal open with an inline error when saving an edit fails', async () => {
    const store = useWorkspacesStore();
    const updateWorkspace = vi.spyOn(store, 'updateWorkspace').mockRejectedValue(new Error('boom'));
    const actions = useWorkspaceListActions();

    actions.openEditWorkspace(workspaceFixture());
    await actions.handleSaveWorkspace(savePayload);

    expect(updateWorkspace).toHaveBeenCalledWith('w1', savePayload);
    expect(actions.bShowWorkspaceModal.value).toBe(true);
    expect(actions.workspaceSaveError.value).toBeTruthy();
    expect(actions.bSavingWorkspace.value).toBe(false);
  });

  it('tracks the archiving workspace and reports a failed unarchive', async () => {
    const store = useWorkspacesStore();
    const actions = useWorkspaceListActions();
    let archivingDuringCall: string | null = null;
    vi.spyOn(store, 'archiveWorkspace').mockImplementation(() => {
      archivingDuringCall = actions.archivingId.value;
      return Promise.reject(new Error('boom'));
    });

    await actions.handleArchiveWorkspace(workspaceFixture({ archived: true }), false);

    expect(archivingDuringCall).toBe('w1');
    expect(actions.archivingId.value).toBeNull();
    expect(notifyApiErrorMock).toHaveBeenCalledWith(
      expect.any(Error),
      'Failed to unarchive workspace'
    );
  });

  it('refuses a new favorite past the limit but still allows removing one', async () => {
    const store = useWorkspacesStore();
    const favorites = Array.from({ length: MAX_FAVORITE_WORKSPACES }, (_, index) =>
      workspaceFixture({ id: `fav-${index}`, isFavorite: true })
    );
    const extra = workspaceFixture({ id: 'extra' });
    store.workspaces = [...favorites, extra];
    const toggleFavorite = vi.spyOn(store, 'toggleFavorite').mockResolvedValue();
    const error = vi.spyOn(useToastStore(), 'error');
    const actions = useWorkspaceListActions();

    await actions.handleToggleFavorite(extra);
    expect(toggleFavorite).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(
      `You can favorite at most ${MAX_FAVORITE_WORKSPACES} workspaces`
    );

    await actions.handleToggleFavorite(favorites[0]);
    expect(toggleFavorite).toHaveBeenCalledWith('fav-0');
  });

  it('ignores favorite toggles on archived workspaces', async () => {
    const store = useWorkspacesStore();
    const toggleFavorite = vi.spyOn(store, 'toggleFavorite').mockResolvedValue();

    await useWorkspaceListActions().handleToggleFavorite(workspaceFixture({ archived: true }));

    expect(toggleFavorite).not.toHaveBeenCalled();
  });

  it('closes the delete modal whether or not the delete succeeds', async () => {
    const store = useWorkspacesStore();
    vi.spyOn(store, 'deleteWorkspace').mockRejectedValue(new Error('boom'));
    const actions = useWorkspaceListActions();
    const workspace = workspaceFixture();

    actions.openDeleteWorkspace(workspace);
    expect(actions.bShowWorkspaceDeleteModal.value).toBe(true);
    expect(actions.deletingWorkspace.value).toEqual(workspace);

    await actions.handleDeleteWorkspace('w1');

    expect(actions.bShowWorkspaceDeleteModal.value).toBe(false);
    expect(notifyApiErrorMock).toHaveBeenCalledWith(
      expect.any(Error),
      'Failed to delete workspace'
    );
  });
});
