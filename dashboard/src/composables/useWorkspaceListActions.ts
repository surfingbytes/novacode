/**
 * Workspace list page actions: create/edit modal state and save flow, delete
 * modal state, archive/unarchive and favorite toggling, with API errors
 * surfaced as toasts (or inline in the edit modal for a failed save).
 */

// node_modules
import { computed, ref } from 'vue';

// stores
import { useWorkspacesStore } from '@/stores/workspaces';
import { useToastStore } from '@/stores/toasts';

// classes
import { apiErrorMessage } from '@/classes/api';
import { notifyApiError } from '@/lib/notifyApiError';

// types
import type { AgentType, Workspace } from '@/@types/index';
import { MAX_FAVORITE_WORKSPACES } from '@/@types/index';

/** Payload emitted by the workspace edit modal on save. */
interface WorkspaceSavePayload {
  name: string;
  path: string;
  group: string | null;
  gitUserName: string | null;
  gitUserEmail: string | null;
  color: string | null;
  defaultAgentType: AgentType | null;
  tags: string[] | null;
  forgeConnectionId?: string | null;
  forgeRepo?: string | null;
}

export function useWorkspaceListActions() {
  const store = useWorkspacesStore();
  const toastStore = useToastStore();

  // -------------------------------------------------- Refs --------------------------------------------------
  const bShowWorkspaceModal = ref<boolean>(false);
  const bSavingWorkspace = ref<boolean>(false);
  const workspaceSaveError = ref<string | null>(null);
  const editingWorkspace = ref<Workspace | undefined>(undefined);
  const archivingId = ref<string | null>(null);

  const newGroupNames = ref<string[]>([]);
  const bShowWorkspaceDeleteModal = ref<boolean>(false);
  const deletingWorkspace = ref<Workspace | undefined>(undefined);

  // -------------------------------------------------- Computed --------------------------------------------------
  /** Groups for workspace modal suggestions (unique non-empty group names, sorted). */
  const existingGroups = computed((): string[] => {
    const set = new Set<string>();
    store.workspaces.forEach((w) => {
      const g = w.group?.trim();
      if (g) {
        set.add(g);
      }
    });
    newGroupNames.value.forEach((g) => {
      set.add(g);
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  });

  /** Tags from other workspaces for suggestions (when editing, exclude current workspace). */
  const existingTags = computed((): string[] => {
    const currentId = editingWorkspace.value?.id;
    const set = new Set<string>();
    store.workspaces.forEach((w) => {
      if (w.id === currentId) {
        return;
      }
      const tags = w.tags;
      if (Array.isArray(tags)) {
        tags.forEach((t) => {
          const s = typeof t === 'string' ? t.trim() : '';
          if (s) {
            set.add(s);
          }
        });
      }
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  });

  // -------------------------------------------------- Methods --------------------------------------------------
  const openCreateWorkspace = (): void => {
    editingWorkspace.value = undefined;
    workspaceSaveError.value = null;
    bShowWorkspaceModal.value = true;
  };

  const openEditWorkspace = (workspace: Workspace): void => {
    editingWorkspace.value = workspace;
    workspaceSaveError.value = null;
    bShowWorkspaceModal.value = true;
  };

  const handleSaveWorkspace = async (payload: WorkspaceSavePayload): Promise<void> => {
    if (bSavingWorkspace.value) return;
    const editing = editingWorkspace.value;
    bSavingWorkspace.value = true;
    workspaceSaveError.value = null;
    try {
      if (editing) {
        await store.updateWorkspace(editing.id, payload);
      } else {
        await store.createWorkspace(payload);
      }
      bShowWorkspaceModal.value = false;
      toastStore.success(editing ? 'Workspace saved' : 'Workspace created');
    } catch (error) {
      workspaceSaveError.value = apiErrorMessage(
        error,
        editing ? 'Failed to save workspace' : 'Failed to create workspace'
      );
    } finally {
      bSavingWorkspace.value = false;
    }
  };

  const openDeleteWorkspace = (workspace: Workspace): void => {
    deletingWorkspace.value = workspace;
    bShowWorkspaceDeleteModal.value = true;
  };

  const handleCreateGroup = (group: string): void => {
    newGroupNames.value.push(group);
  };

  const handleArchiveWorkspace = async (workspace: Workspace, archived: boolean): Promise<void> => {
    archivingId.value = workspace.id;
    try {
      await store.archiveWorkspace(workspace.id, archived);
    } catch (err: unknown) {
      notifyApiError(err, `Failed to ${archived ? 'archive' : 'unarchive'} workspace`);
    } finally {
      archivingId.value = null;
    }
  };

  const handleToggleFavorite = async (workspace: Workspace): Promise<void> => {
    if (workspace.archived) {
      return;
    }
    if (!workspace.isFavorite && store.favoriteWorkspaces.length >= MAX_FAVORITE_WORKSPACES) {
      toastStore.error(`You can favorite at most ${MAX_FAVORITE_WORKSPACES} workspaces`);
      return;
    }
    try {
      await store.toggleFavorite(workspace.id);
    } catch (err: unknown) {
      notifyApiError(err, 'Failed to update favorite');
    }
  };

  const handleDeleteWorkspace = async (id: string): Promise<void> => {
    try {
      await store.deleteWorkspace(id);
    } catch (err: unknown) {
      notifyApiError(err, 'Failed to delete workspace');
    } finally {
      bShowWorkspaceDeleteModal.value = false;
    }
  };

  return {
    bShowWorkspaceModal,
    bSavingWorkspace,
    workspaceSaveError,
    editingWorkspace,
    archivingId,
    bShowWorkspaceDeleteModal,
    deletingWorkspace,
    existingGroups,
    existingTags,
    openCreateWorkspace,
    openEditWorkspace,
    handleSaveWorkspace,
    openDeleteWorkspace,
    handleCreateGroup,
    handleArchiveWorkspace,
    handleToggleFavorite,
    handleDeleteWorkspace
  };
}
