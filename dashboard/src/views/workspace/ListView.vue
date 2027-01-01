<script setup lang="ts">
// node_modules
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

// components
import PageShell from '@/components/layout/PageShell.vue';
import NewSessionModal from '@/components/NewSessionModal.vue';
import WorkspaceCard from '@/components/workspace/WorkspaceCard.vue';
import WorkspaceDeleteModal from '@/components/workspace/DeleteModal.vue';
import WorkspaceEditModal from '@/components/workspace/EditModal.vue';
import RecentlyActiveSessions from '@/components/workspace/RecentlyActiveSessions.vue';
import ContextMenu from '@/components/ContextMenu.vue';
import ListPageSkeleton from '@/components/ui/ListPageSkeleton.vue';
import TourModal from '@/components/TourModal.vue';
import type { ContextMenuItem } from '@/components/ContextMenu.vue';

// stores
import { useWorkspacesStore } from '@/stores/workspaces';
import { useToastStore } from '@/stores/toasts';

// composables
import { useAgentAuth } from '@/composables/useAgentAuth';
import { useAgentCapabilities } from '@/composables/useAgentCapabilities';
import { useCreateSession } from '@/composables/useCreateSession';
import { useWorkspaceGroups } from '@/composables/useWorkspaceGroups';
import { useWorkspaceListActions } from '@/composables/useWorkspaceListActions';

// classes
import { settingsApi } from '@/classes/api';

// types
import type { Workspace } from '@/@types/index';
import { DEFAULT_WORKSPACE_BROWSE_ROOT } from '@/@types/index';

// -------------------------------------------------- Store --------------------------------------------------
const store = useWorkspacesStore();
const toastStore = useToastStore();
const router = useRouter();
const {
  claudeAvailable,
  cursorAvailable,
  mistralVibeAvailable,
  openCodeAvailable,
  codexAvailable,
  bCapabilitiesLoaded,
  ensureLoaded: ensureAgentCapabilitiesLoaded
} = useAgentCapabilities();
// Warms the shared agent auth status read by Setup and Settings
const agentAuth = useAgentAuth();
const {
  bShowNewSession,
  newSessionWorkspace,
  newSessionTags,
  bCreating,
  createError,
  openNewSession,
  createSession
} = useCreateSession();
const { groupedWorkspaces, groupedArchivedWorkspaces, archivedCount, workspaceHasBusySession } =
  useWorkspaceGroups();
const {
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
} = useWorkspaceListActions();

// -------------------------------------------------- Refs --------------------------------------------------
const bShowArchived = ref<boolean>(false);
const bShowTour = ref<boolean>(false);
const workspaceBrowseRoot = ref<string>(DEFAULT_WORKSPACE_BROWSE_ROOT);

const bCtxMenuOpen = ref<boolean>(false);
const ctxMenuX = ref(0);
const ctxMenuY = ref(0);
const ctxMenuItems = ref<ContextMenuItem[]>([]);
let ctxWorkspacePickHandler: ((key: string) => void) | null = null;

// -------------------------------------------------- Methods --------------------------------------------------
/** Display path: `.` (browse root) shows as the absolute root. */
function formatWorkspacePath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed || trimmed === '.' || trimmed === '/') {
    return workspaceBrowseRoot.value || DEFAULT_WORKSPACE_BROWSE_ROOT;
  }
  return trimmed.replace(/^\//, '');
}

const openWorkspace = (id: string): void => {
  void router.push(`/workspace/${id}`);
};

function workspaceContextItems(workspace: Workspace): ContextMenuItem[] {
  const arch = workspace.archived;
  const items: ContextMenuItem[] = [
    { key: 'open', label: 'Open', icon: 'open_in_new' },
  ];
  if (!arch) {
    items.push({ key: 'new-session', label: 'New session', icon: 'add' });
  }
  items.push(
    { key: 'edit', label: 'Edit…', icon: 'edit' },
    { key: 'archive', label: arch ? 'Unarchive' : 'Archive', icon: arch ? 'unarchive' : 'inventory_2' },
    { key: 'delete', label: 'Delete…', icon: 'delete', danger: true }
  );
  return items;
}

function openWorkspaceContextMenu(e: MouseEvent, workspace: Workspace): void {
  e.preventDefault();
  e.stopPropagation();
  ctxMenuItems.value = workspaceContextItems(workspace);
  ctxWorkspacePickHandler = (key: string) => {
    if (key === 'open') {
      openWorkspace(workspace.id);
      return;
    }
    if (key === 'new-session') {
      openNewSession(workspace);
      return;
    }
    if (key === 'edit') {
      openEditWorkspace(workspace);
      return;
    }
    if (key === 'archive') {
      void handleArchiveWorkspace(workspace, !workspace.archived);
      return;
    }
    if (key === 'delete') {
      openDeleteWorkspace(workspace);
    }
  };
  ctxMenuX.value = e.clientX;
  ctxMenuY.value = e.clientY;
  bCtxMenuOpen.value = true;
}

function onWorkspaceContextPick(key: string): void {
  const fn = ctxWorkspacePickHandler;
  ctxWorkspacePickHandler = null;
  fn?.(key);
}

const fetchFirstStartStatus = async (): Promise<void> => {
  ensureAgentCapabilitiesLoaded();
  const [, settingsResult] = await Promise.allSettled([agentAuth.refreshAll(), settingsApi.get()]);
  if (settingsResult.status === 'fulfilled' && settingsResult.value.data.workspaceBrowseRoot) {
    workspaceBrowseRoot.value = settingsResult.value.data.workspaceBrowseRoot;
  }
  if (settingsResult.status === 'fulfilled' && settingsResult.value.data.tourCompleted === false) {
    bShowTour.value = true;
  }
};

/** Done, Skip and the card actions all end the tour; a failed save still closes it. */
const completeTour = async (): Promise<void> => {
  bShowTour.value = false;
  try {
    await settingsApi.update({ tourCompleted: true });
  } catch {
    toastStore.error('Failed to save tour progress');
  }
};

const handleTourAddWorkspace = (): void => {
  void completeTour();
  openCreateWorkspace();
};

// -------------------------------------------------- Lifecycle --------------------------------------------------
onMounted((): void => {
  void store.fetchAll();
  void store.ensureSessionsInitialized();
  void fetchFirstStartStatus();
});
</script>

<template>
  <PageShell>
    <!-- Header -->
    <div class="ws-header">
      <div class="ws-header__heading">
        <div class="nc-eyebrow ws-eyebrow">// workspaces</div>
        <h1 class="ws-title">Workspaces</h1>
      </div>
      <button
        v-if="!store.bIsLoading && store.workspaces.length > 0"
        class="ws-add-btn"
        @click="openCreateWorkspace"
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14 M5 12h14"/></svg>
        Add workspace
      </button>
      <p class="ws-subtitle">
        Pick a project to start a session, browse files, or manage git. Paths are under
        <code class="ws-path-pill nc-mono">{{ workspaceBrowseRoot }}</code>.
      </p>
    </div>

    <!-- Loading -->
    <Transition name="fade" mode="out-in">
      <div v-if="store.bIsLoading && store.workspaces.length === 0" key="loading">
        <ListPageSkeleton variant="workspaces" :count="6" label="Loading workspaces" />
      </div>

      <!-- Load failed: do not pretend there are no workspaces -->
      <div
        v-else-if="store.bWorkspacesLoadFailed && store.workspaces.length === 0"
        key="error"
        class="ws-state"
      >
        <div class="ws-empty-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22.61 16.95A5 5 0 0018 10h-1.26a8 8 0 00-7.05-6M5 5a8 8 0 004 15h9a5 5 0 001.7-.3M1 1l22 22"/></svg>
        </div>
        <p class="ws-state-title">Couldn't load workspaces</p>
        <p class="ws-state-text">The request to the API failed. It will retry automatically, or check that the server is running and try again.</p>
        <button class="ws-retry-btn" type="button" @click="store.reloadAfterReconnect()">
          Try again
        </button>
      </div>

      <!-- Empty state -->
      <div v-else-if="store.workspaces.length === 0" key="empty" class="ws-state">
        <div class="ws-empty-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 012-2h3.5l2 2H19a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/></svg>
        </div>
        <p class="ws-state-title">No workspaces yet</p>
        <p class="ws-state-text">Add your first workspace to manage projects and collaborate with AI.</p>
        <button class="ws-add-btn" @click="openCreateWorkspace">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14 M5 12h14"/></svg>
          Add workspace
        </button>
      </div>

      <!-- Workspace grid (grouped) -->
      <div v-else key="grid">
        <template v-for="section in groupedWorkspaces" :key="section.groupLabel">
          <div class="ws-group-header">
            <span class="nc-eyebrow">// {{ section.groupLabel.toLowerCase() }}</span>
            <span class="ws-group-count nc-mono">{{ section.workspaces.length }} workspace{{ section.workspaces.length === 1 ? '' : 's' }}</span>
          </div>
          <div class="ws-grid">
            <WorkspaceCard
              v-for="workspace in section.workspaces"
              :key="workspace.id"
              :workspace="workspace"
              :display-path="formatWorkspacePath(workspace.path)"
              :b-busy="workspaceHasBusySession(workspace.id)"
              :b-archiving="archivingId === workspace.id"
              @open="openWorkspace(workspace.id)"
              @context-menu="openWorkspaceContextMenu($event, workspace)"
              @toggle-favorite="handleToggleFavorite(workspace)"
              @edit="openEditWorkspace(workspace)"
              @archive="handleArchiveWorkspace(workspace, $event)"
              @delete="openDeleteWorkspace(workspace)"
              @new-session="openNewSession(workspace)"
            />
          </div>
        </template>

        <!-- Archived workspaces toggle -->
        <div v-if="archivedCount > 0" style="margin-top: 32px;">
          <button class="ws-archived-toggle" @click="bShowArchived = !bShowArchived">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" :style="{ transform: bShowArchived ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
            Archived
            <span class="ws-archived-count">{{ archivedCount }}</span>
          </button>

          <Transition name="fade">
            <div v-if="bShowArchived" style="margin-top: 16px;">
              <template v-for="section in groupedArchivedWorkspaces" :key="'arch-' + section.groupLabel">
                <div class="ws-group-header" style="opacity: 0.6;">
                  <span class="nc-eyebrow">// {{ section.groupLabel.toLowerCase() }}</span>
                </div>
                <div class="ws-grid" style="opacity: 0.55;">
                  <WorkspaceCard
                    v-for="workspace in section.workspaces"
                    :key="workspace.id"
                    :workspace="workspace"
                    :display-path="formatWorkspacePath(workspace.path)"
                    :b-archiving="archivingId === workspace.id"
                    @open="openWorkspace(workspace.id)"
                    @context-menu="openWorkspaceContextMenu($event, workspace)"
                    @archive="handleArchiveWorkspace(workspace, $event)"
                    @delete="openDeleteWorkspace(workspace)"
                  />
                </div>
              </template>
            </div>
          </Transition>
        </div>
      </div>
    </Transition>

    <RecentlyActiveSessions />
  </PageShell>

  <WorkspaceEditModal
    v-model="bShowWorkspaceModal"
    :workspace="editingWorkspace"
    :existing-groups="existingGroups"
    :existing-tags="existingTags"
    :cursor-available="cursorAvailable"
    :claude-available="claudeAvailable"
    :mistral-vibe-available="mistralVibeAvailable"
    :open-code-available="openCodeAvailable"
    :codex-available="codexAvailable"
    :browse-root="workspaceBrowseRoot"
    :saving="bSavingWorkspace"
    :server-error="workspaceSaveError"
    @create-group="handleCreateGroup"
    @save="handleSaveWorkspace"
  />

  <WorkspaceDeleteModal
    v-model="bShowWorkspaceDeleteModal"
    :workspace="deletingWorkspace"
    @delete="handleDeleteWorkspace"
  />

  <NewSessionModal
    v-model="bShowNewSession"
    :loading="bCreating"
    :error="createError"
    :default-agent-type="newSessionWorkspace?.defaultAgentType ?? null"
    :claude-available="claudeAvailable"
    :cursor-available="cursorAvailable"
    :mistral-vibe-available="mistralVibeAvailable"
    :open-code-available="openCodeAvailable"
    :codex-available="codexAvailable"
    :agents-loaded="bCapabilitiesLoaded"
    :existing-tags="newSessionTags"
    allow-orchestrator
    @create="createSession"
  />

  <TourModal
    v-model="bShowTour"
    @done="completeTour"
    @skip="completeTour"
    @add-workspace="handleTourAddWorkspace"
  />

  <ContextMenu
    v-model="bCtxMenuOpen"
    :x="ctxMenuX"
    :y="ctxMenuY"
    :items="ctxMenuItems"
    @pick="onWorkspaceContextPick"
  />
</template>

<style scoped>
/* ── transitions ─────────────────────────────────────────── */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* ── page header ─────────────────────────────────────────── */
.ws-header {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas:
    'heading button'
    'subtitle subtitle';
  align-items: start;
  column-gap: 16px;
  margin-bottom: 32px;
}

.ws-header__heading {
  grid-area: heading;
}

.ws-header > .ws-add-btn {
  grid-area: button;
}

.ws-title {
  font-size: 22px;
  font-weight: 600;
  color: var(--fg);
  margin: 4px 0 6px;
  letter-spacing: -0.3px;
}

.ws-subtitle {
  grid-area: subtitle;
  font-size: 13px;
  color: var(--fg-subtle);
  margin: 0;
  line-height: 1.5;
}

.ws-path-pill {
  display: inline;
  background: var(--bg-elev-2);
  border: 1px solid var(--line);
  border-radius: 4px;
  padding: 1px 5px;
  font-size: 11.5px;
  color: var(--fg-muted);
}

.ws-add-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  background: var(--accent);
  color: #fff;
  border: none;
  border-radius: 6px;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: opacity 0.1s;
}
.ws-add-btn:hover {
  opacity: 0.88;
}

.ws-retry-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  margin-top: 6px;
  background: var(--bg-elev);
  color: var(--fg);
  border: 1px solid var(--line-strong);
  border-radius: 6px;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: background 0.1s, border-color 0.1s;
}
.ws-retry-btn:hover {
  background: var(--bg-hover);
}

/* ── loading / empty states ──────────────────────────────── */
.ws-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 72px 24px;
  gap: 10px;
  text-align: center;
}

.ws-empty-icon {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  background: var(--bg-elev);
  border: 1px solid var(--line);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--fg-muted);
  margin-bottom: 4px;
}

.ws-state-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--fg);
  margin: 0;
}

.ws-state-text {
  font-size: 13px;
  color: var(--fg-subtle);
  margin: 0;
  max-width: 340px;
  line-height: 1.5;
}

/* ── group header ────────────────────────────────────────── */
.ws-group-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  margin-top: 28px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line);
}
.ws-group-header:first-child {
  margin-top: 0;
}

.ws-group-count {
  font-size: 11px;
  color: var(--fg-subtle);
}

/* ── workspace grid ──────────────────────────────────────── */
.ws-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 10px;
  margin-bottom: 4px;
}

/* ── archived toggle ─────────────────────────────────────── */
.ws-archived-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: transparent;
  color: var(--fg-muted);
  font-size: 12.5px;
  cursor: pointer;
  transition: background 0.1s, color 0.1s;
}
.ws-archived-toggle:hover {
  background: var(--bg-hover);
  color: var(--fg);
}

.ws-archived-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 16px;
  padding: 0 5px;
  border-radius: 8px;
  background: var(--bg-elev-2);
  border: 1px solid var(--line);
  font-size: 10.5px;
  color: var(--fg-muted);
  font-family: 'JetBrains Mono', ui-monospace, monospace;
}
</style>
