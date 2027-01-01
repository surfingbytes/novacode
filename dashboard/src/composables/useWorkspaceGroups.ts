/**
 * Derived lists for the workspace list page: active and archived workspaces
 * bucketed by group, plus which workspaces have a running session.
 */

// node_modules
import { computed } from 'vue';

// stores
import { useWorkspacesStore } from '@/stores/workspaces';

// types
import type { Workspace } from '@/@types/index';

interface WorkspaceGroup {
  groupLabel: string;
  workspaces: Workspace[];
}

/** Named groups sorted by label, then the ungrouped workspaces as a trailing "Ungrouped" section. */
function buildGroupedList(workspaces: Workspace[]): WorkspaceGroup[] {
  const byGroup = new Map<string, Workspace[]>();
  const ungrouped: Workspace[] = [];
  for (const workspace of workspaces) {
    const g = workspace.group?.trim() || null;
    if (!g) {
      ungrouped.push(workspace);
    } else {
      const list = byGroup.get(g) ?? [];
      list.push(workspace);
      byGroup.set(g, list);
    }
  }
  const result: WorkspaceGroup[] = [];
  const sortedGroups = [...byGroup.keys()].sort((a, b) => a.localeCompare(b));
  for (const label of sortedGroups) {
    result.push({ groupLabel: label, workspaces: byGroup.get(label)! });
  }
  if (ungrouped.length > 0) {
    result.push({ groupLabel: 'Ungrouped', workspaces: ungrouped });
  }
  return result;
}

export function useWorkspaceGroups() {
  const store = useWorkspacesStore();

  // -------------------------------------------------- Computed --------------------------------------------------
  /** Active (non-archived) workspaces grouped. */
  const groupedWorkspaces = computed(() =>
    buildGroupedList(store.workspaces.filter((w) => !w.archived))
  );

  /** Archived workspaces grouped. */
  const groupedArchivedWorkspaces = computed(() =>
    buildGroupedList(store.workspaces.filter((w) => w.archived))
  );

  const archivedCount = computed(() => store.workspaces.filter((w) => w.archived).length);

  const busyWorkspaceIds = computed(() => {
    const ids = new Set<string>();
    store.allSessions.forEach((session) => {
      if (!session.archived && session.busy) {
        ids.add(session.workspaceId);
      }
    });
    return ids;
  });

  // -------------------------------------------------- Methods --------------------------------------------------
  const workspaceHasBusySession = (id: string): boolean => busyWorkspaceIds.value.has(id);

  return {
    groupedWorkspaces,
    groupedArchivedWorkspaces,
    archivedCount,
    workspaceHasBusySession
  };
}
