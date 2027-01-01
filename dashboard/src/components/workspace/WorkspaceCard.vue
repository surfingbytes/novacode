<script setup lang="ts">
// node_modules
import { computed } from 'vue';

// types
import type { Workspace } from '@/@types/index';

// -------------------------------------------------- Props --------------------------------------------------

const props = withDefaults(
  defineProps<{
    /** Archived workspaces render the reduced card: unarchive/delete only, no bottom row. */
    workspace: Workspace;
    /** Path as shown on the card (already formatted by the list). */
    displayPath: string;
    /** One of the workspace's sessions is running. */
    bBusy?: boolean;
    /** Archive/unarchive request for this workspace is in flight. */
    bArchiving?: boolean;
  }>(),
  {
    bBusy: false,
    bArchiving: false
  }
);

// -------------------------------------------------- Emits --------------------------------------------------

const emit = defineEmits<{
  open: [];
  contextMenu: [event: MouseEvent];
  toggleFavorite: [];
  edit: [];
  /** Target archived state: true from an active card, false from an archived one. */
  archive: [archived: boolean];
  delete: [];
  newSession: [];
}>();

// -------------------------------------------------- Computed --------------------------------------------------

const bArchived = computed(() => props.workspace.archived);

const color = computed(() => props.workspace.color || 'var(--accent)');

const folderIconStyle = computed(() => ({
  background: `color-mix(in oklab, ${color.value} 22%, transparent)`,
  color: color.value
}));

const favoriteLabel = computed(() =>
  props.workspace.isFavorite ? 'Remove favorite' : 'Add to favorites'
);

const agentChipLabel = computed(() => {
  const agentType = props.workspace.defaultAgentType;
  if (agentType === 'cursor-agent') return 'cursor';
  if (agentType === 'mistral-vibe') return 'vibe';
  if (agentType === 'claude') return 'claude';
  return 'opencode';
});
</script>

<template>
  <div
    class="ws-card"
    :class="{ 'nc-row-hover': !bArchived }"
    role="link"
    tabindex="0"
    @click="emit('open')"
    @keydown.enter.self="emit('open')"
    @contextmenu.prevent.stop="emit('contextMenu', $event)"
  >
    <!-- 3px color bar -->
    <div class="ws-card__bar" :style="{ background: color }" />
    <!-- Top row: icon + name/path + actions -->
    <div class="ws-card__top">
      <div class="ws-card__folder-icon" :style="folderIconStyle">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
          :aria-hidden="bArchived ? undefined : 'true'"
        >
          <path d="M3 7a2 2 0 012-2h3.5l2 2H19a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
        </svg>
      </div>
      <div class="ws-card__info">
        <div class="ws-card__name">{{ workspace.name }}</div>
        <div class="ws-card__path nc-mono">{{ displayPath }}</div>
      </div>
      <template v-if="!bArchived">
        <!-- Busy indicator -->
        <span v-if="bBusy" class="nc-status-dot busy" />
        <button
          type="button"
          class="ws-fav-btn"
          :class="{ 'ws-fav-btn--on': workspace.isFavorite }"
          :title="favoriteLabel"
          :aria-label="favoriteLabel"
          :aria-pressed="workspace.isFavorite"
          @click.prevent.stop="emit('toggleFavorite')"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            :fill="workspace.isFavorite ? 'currentColor' : 'none'"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path
              d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 6.91-1.01L12 2z"
            />
          </svg>
        </button>
      </template>
      <!-- Secondary actions (hover-only) -->
      <div class="ws-card__actions">
        <button
          v-if="!bArchived"
          class="ws-icon-btn"
          title="Edit"
          aria-label="Edit"
          @click.prevent.stop="emit('edit')"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path
              d="M11 4H5a2 2 0 00-2 2v13a2 2 0 002 2h13a2 2 0 002-2v-6 M18.5 2.5a2.12 2.12 0 013 3L12 15l-4 1 1-4z"
            />
          </svg>
        </button>
        <button
          v-if="bArchived"
          class="ws-icon-btn"
          title="Unarchive"
          aria-label="Unarchive"
          :disabled="bArchiving"
          @click.prevent.stop="emit('archive', false)"
        >
          <div v-if="bArchiving" class="ws-btn-spinner" />
          <svg
            v-else
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M3 7h18 M5 7l2-4h10l2 4 M9 11v6 M15 11v6" />
          </svg>
        </button>
        <button
          v-else
          class="ws-icon-btn ws-icon-btn--warn"
          title="Archive"
          aria-label="Archive"
          :disabled="bArchiving"
          @click.prevent.stop="emit('archive', true)"
        >
          <div v-if="bArchiving" class="ws-btn-spinner" />
          <svg
            v-else
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M3 7h18 M5 7v12a2 2 0 002 2h10a2 2 0 002-2V7 M10 11h4" />
          </svg>
        </button>
        <button
          class="ws-icon-btn ws-icon-btn--danger"
          title="Delete"
          aria-label="Delete"
          @click.prevent.stop="emit('delete')"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path
              d="M3 6h18 M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2 M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"
            />
          </svg>
        </button>
      </div>
    </div>
    <!-- Bottom row: agent chip + new session -->
    <div v-if="!bArchived" class="ws-card__bottom">
      <div class="ws-card__bottom-meta">
        <span
          v-if="workspace.defaultAgentType"
          class="nc-chip"
          :class="{
            'agent-claude': workspace.defaultAgentType === 'claude',
            'agent-cursor': workspace.defaultAgentType === 'cursor-agent',
            'agent-vibe': workspace.defaultAgentType === 'mistral-vibe',
            'agent-opencode': workspace.defaultAgentType === 'open-code'
          }"
        >
          {{ agentChipLabel }}
        </span>
        <span v-if="workspace.defaultAgentType" class="ws-card__agent-label nc-mono"
          >· default agent</span
        >
      </div>
      <button
        class="ws-new-session-btn"
        title="New session"
        @click.prevent.stop="emit('newSession')"
      >
        New session
      </button>
    </div>
  </div>
</template>

<style scoped>
/* ── workspace card ──────────────────────────────────────── */
.ws-card {
  position: relative;
  background: var(--bg-elev);
  border: 1px solid var(--line);
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
  transition:
    border-color 0.12s,
    box-shadow 0.12s;
  display: flex;
  flex-direction: column;
}
.ws-card:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.ws-card:hover {
  border-color: var(--line-strong);
  box-shadow: 0 2px 8px color-mix(in oklab, var(--fg) 6%, transparent);
}
.ws-card:hover .ws-card__actions {
  opacity: 1;
  pointer-events: auto;
}

.ws-card__bar {
  height: 3px;
  width: 100%;
  flex-shrink: 0;
}

.ws-card__top {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 12px 10px;
  flex: 1;
}

.ws-card__folder-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.ws-card__info {
  flex: 1;
  min-width: 0;
}

.ws-card__name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--fg);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.3;
}

.ws-card__path {
  font-size: 11px;
  color: var(--fg-subtle);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 2px;
}

/* Primary action — bottom row, right-aligned */
.ws-new-session-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 22px;
  padding: 0 6px;
  margin-left: auto;
  border: none;
  border-radius: 5px;
  background: transparent;
  color: var(--fg-muted);
  font-size: 10.5px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  flex-shrink: 0;
  transition:
    background 0.1s,
    color 0.1s;
}
.ws-new-session-btn:hover,
.ws-new-session-btn:focus-visible {
  background: var(--bg-hover);
  color: var(--fg);
}

.ws-fav-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--fg-subtle);
  cursor: pointer;
  flex-shrink: 0;
  transition:
    background 0.1s,
    color 0.1s;
}
.ws-fav-btn:hover {
  background: var(--bg-hover);
  color: var(--fg-muted);
}
.ws-fav-btn--on {
  color: var(--accent);
}
.ws-fav-btn--on:hover {
  color: var(--accent);
  background: color-mix(in oklab, var(--accent) 12%, transparent);
}

/* Secondary actions — hidden until card hover */
.ws-card__actions {
  display: flex;
  align-items: center;
  gap: 2px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.12s;
  flex-shrink: 0;
}

.ws-icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--fg-muted);
  cursor: pointer;
  transition:
    background 0.1s,
    color 0.1s;
}
.ws-icon-btn:hover {
  background: var(--bg-hover);
  color: var(--fg);
}
.ws-icon-btn--warn:hover {
  background: color-mix(in oklab, var(--warn, #d97706) 14%, transparent);
  color: var(--warn, #d97706);
}
.ws-icon-btn--danger:hover {
  background: color-mix(in oklab, var(--danger) 14%, transparent);
  color: var(--danger);
}
.ws-icon-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Touch devices / small screens: actions can't rely on hover —
   keep them visible with larger, well-spaced touch targets */
@media (hover: none), (max-width: 1024px) {
  .ws-card__actions {
    opacity: 1;
    pointer-events: auto;
    gap: 8px;
  }
  .ws-icon-btn {
    width: 36px;
    height: 36px;
  }
}

@keyframes ws-spin {
  to {
    transform: rotate(360deg);
  }
}

.ws-btn-spinner {
  width: 11px;
  height: 11px;
  border: 1.5px solid currentColor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: ws-spin 0.6s linear infinite;
  opacity: 0.6;
}

/* Bottom row */
.ws-card__bottom {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px 10px;
  min-height: 22px;
}
.ws-card__bottom-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.ws-card__agent-label {
  font-size: 10.5px;
  color: var(--fg-subtle);
}
</style>
