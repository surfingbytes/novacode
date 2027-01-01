<script setup lang="ts">
// node_modules
import { ref, computed, onMounted, onBeforeUnmount, nextTick, watch } from 'vue';

// components
import GlobalSearchResultGroup from '@/components/search/GlobalSearchResultGroup.vue';

// composables
import { useGlobalSearch } from '@/composables/useGlobalSearch';
import { useGlobalSearchNavigation } from '@/composables/useGlobalSearchNavigation';

// utils
import {
  buildResultGroups,
  commandsToResults,
  resultKey,
  type SearchResult,
  type SearchResultGroup
} from '@/utils/globalSearch';

// -------------------------------------------------- Props --------------------------------------------------
const props = defineProps<{
  isOpen: boolean;
}>();

// -------------------------------------------------- Emits --------------------------------------------------
const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'navigate'): void;
}>();

// -------------------------------------------------- Composables --------------------------------------------------
const { paletteCommands, openResult } = useGlobalSearchNavigation();
const { searchQuery, searchResults, bLoading, errorMessage, scheduleSearch, cancelPendingSearch } =
  useGlobalSearch(() => hasResults.value);

// -------------------------------------------------- Refs --------------------------------------------------
const modalRef = ref<HTMLElement | null>(null);
const searchInputRef = ref<HTMLInputElement | null>(null);
const activeResultIndex = ref<number>(-1);

// -------------------------------------------------- Computed --------------------------------------------------
const commandResults = computed<SearchResult[]>(() =>
  commandsToResults(paletteCommands.value, searchQuery.value.trim())
);

const resultGroups = computed<SearchResultGroup[]>(() =>
  buildResultGroups(commandResults.value, searchResults.value)
);

/** Flat result list in the exact render order of the groups (keyboard navigation order). */
const flatResults = computed<SearchResult[]>(() =>
  resultGroups.value.flatMap((group) => group.items)
);

const totalResults = computed(() => flatResults.value.length);

const hasResults = computed(() => totalResults.value > 0);

const resultIndexByKey = computed<Map<string, number>>(() => {
  return new Map(flatResults.value.map((result, index) => [resultKey(result), index]));
});

// -------------------------------------------------- Methods --------------------------------------------------
function handleDocumentKeydown(event: KeyboardEvent): void {
  if (!props.isOpen || event.key !== 'Escape') {
    return;
  }
  emit('close');
}

function scrollActiveResultIntoView(): void {
  void nextTick(() => {
    const el = modalRef.value?.querySelector(`[data-flat-index="${activeResultIndex.value}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  });
}

function onSearchInputKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const count = flatResults.value.length;
    if (count === 0) {
      return;
    }
    const delta = event.key === 'ArrowDown' ? 1 : -1;
    activeResultIndex.value = (activeResultIndex.value + delta + count) % count;
    scrollActiveResultIntoView();
    return;
  }
  if (event.key === 'Enter') {
    event.preventDefault();
    const target = flatResults.value[activeResultIndex.value] ?? flatResults.value[0];
    if (target) {
      navigateToResult(target);
    }
  }
}

function navigateToResult(result: SearchResult): void {
  emit('close');
  emit('navigate');
  openResult(result);
}

async function focusSearchInput(): Promise<void> {
  await nextTick();
  searchInputRef.value?.focus();
  searchInputRef.value?.select();
}

// -------------------------------------------------- Watchers --------------------------------------------------
watch(
  searchQuery,
  () => {
    activeResultIndex.value = -1;
    scheduleSearch();
  },
  { immediate: false }
);

watch(
  () => props.isOpen,
  async (isOpen) => {
    if (isOpen) {
      await focusSearchInput();
    }
  },
  { immediate: true }
);

// -------------------------------------------------- Lifecycle --------------------------------------------------
onMounted(() => {
  document.addEventListener('keydown', handleDocumentKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleDocumentKeydown);
  cancelPendingSearch();
});
</script>

<template>
  <Teleport to="body">
    <Transition name="search-fade">
      <div
        v-if="isOpen"
        class="search-overlay"
        aria-modal="true"
        role="dialog"
        @click="emit('close')"
      >
        <div ref="modalRef" class="search-panel" @click.stop>
          <!-- Search input -->
          <div class="search-input-row">
            <svg
              class="search-input-icon"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M16.5 16.5L21 21" />
            </svg>
            <input
              ref="searchInputRef"
              v-model="searchQuery"
              type="text"
              placeholder="Search or jump to…"
              class="search-input"
              autocomplete="off"
              role="combobox"
              aria-expanded="true"
              aria-controls="search-results-list"
              :aria-activedescendant="
                activeResultIndex >= 0 ? `search-result-${activeResultIndex}` : undefined
              "
              @keydown="onSearchInputKeydown"
            />
            <button
              v-if="searchQuery"
              class="search-clear"
              aria-label="Clear search"
              @click="searchQuery = ''"
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M18 6L6 18 M6 6l12 12" />
              </svg>
            </button>
            <button class="search-close" aria-label="Close" @click="emit('close')">Cancel</button>
          </div>

          <!-- Results -->
          <div id="search-results-list" class="search-results" role="listbox">
            <!-- Loading -->
            <div v-if="bLoading" class="search-state">
              <div class="search-spinner" />
              <span>Searching…</span>
            </div>

            <!-- Error -->
            <div v-else-if="errorMessage" class="search-state search-state--error">
              {{ errorMessage }}
            </div>

            <!-- No results -->
            <div v-else-if="searchQuery && !hasResults" class="search-state">
              No results for "{{ searchQuery }}"
            </div>

            <!-- Results (commands when empty; commands + matches when typing) -->
            <template v-else-if="hasResults">
              <template v-for="group in resultGroups" :key="group.key">
                <GlobalSearchResultGroup
                  v-if="group.items.length > 0"
                  :label="group.label"
                  :items="group.items"
                  :icon="group.icon"
                  :index-by-key="resultIndexByKey"
                  :active-index="activeResultIndex"
                  @select="navigateToResult"
                  @activate="activeResultIndex = $event"
                />
              </template>
            </template>
          </div>

          <!-- Footer -->
          <div v-if="hasResults" class="search-footer nc-mono">
            {{
              searchQuery
                ? `${totalResults} result${totalResults !== 1 ? 's' : ''}`
                : '⌘K search · ⌘N new session · ⌘F find · ⌘S save'
            }}
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.search-overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 64px 16px 16px;
  background: color-mix(in oklab, var(--bg) 75%, transparent);
  backdrop-filter: blur(4px);
}

.search-panel {
  width: 100%;
  max-width: 640px;
  background: var(--bg-elev-2);
  border-radius: 12px;
  border: 1px solid var(--line-strong);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.6);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - 80px);
}

.search-input-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--line);
  flex-shrink: 0;
}

.search-input-icon {
  color: var(--fg-subtle);
  flex-shrink: 0;
}

.search-input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  font: inherit;
  font-size: 13.5px;
  color: var(--fg);
  padding: 0;
  height: auto;
  min-height: 0;
  border-radius: 0;
}
.search-input::placeholder {
  color: var(--fg-subtle);
}

.search-clear {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 4px;
  border: none;
  background: transparent;
  color: var(--fg-subtle);
  cursor: pointer;
  flex-shrink: 0;
  transition:
    background 0.1s,
    color 0.1s;
}
.search-clear:hover {
  background: var(--bg-hover);
  color: var(--fg);
}

/* Mobile has no Esc key; desktop closes via Esc / overlay click. */
.search-close {
  height: 22px;
  padding: 0 6px;
  border-radius: 4px;
  border: none;
  background: transparent;
  font: inherit;
  font-size: 12.5px;
  color: var(--fg-muted);
  cursor: pointer;
  flex-shrink: 0;
}
.search-close:hover {
  background: var(--bg-hover);
  color: var(--fg);
}
@media (min-width: 1024px) {
  .search-close {
    display: none;
  }
}

.search-results {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  scrollbar-width: thin;
  scrollbar-color: var(--line-strong) transparent;
}

.search-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 24px 16px;
  font-size: 13px;
  color: var(--fg-muted);
}

.search-state--error {
  color: var(--danger);
}

.search-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid var(--line-strong);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
  flex-shrink: 0;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.search-footer {
  padding: 8px 14px;
  border-top: 1px solid var(--line);
  font-size: 11px;
  color: var(--fg-subtle);
  flex-shrink: 0;
}

.search-fade-enter-active,
.search-fade-leave-active {
  transition: opacity 0.12s;
}
.search-fade-enter-from,
.search-fade-leave-to {
  opacity: 0;
}
</style>
