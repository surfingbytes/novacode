<script setup lang="ts">
// utils
import { relativeTimeShort } from '@/utils/relativeTime';
import { resultKey, type SearchGroupIcon, type SearchResult } from '@/utils/globalSearch';

// -------------------------------------------------- Props --------------------------------------------------
const props = defineProps<{
  label: string;
  items: SearchResult[];
  icon: SearchGroupIcon;
  /** Position of every result in the flat keyboard-navigation order, by `resultKey`. */
  indexByKey: Map<string, number>;
  activeIndex: number;
}>();

// -------------------------------------------------- Emits --------------------------------------------------
const emit = defineEmits<{
  (e: 'select', result: SearchResult): void;
  (e: 'activate', index: number): void;
}>();

// -------------------------------------------------- Constants --------------------------------------------------
const ICON_PATHS: Record<SearchGroupIcon, string> = {
  command: 'M4 17l6-6-6-6 M12 19h8',
  folder: 'M3 7a2 2 0 012-2h3.5l2 2H19a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z',
  terminal: 'M4 7l4 5-4 5 M12 19h8',
  layers: 'M12 2l9 5-9 5-9-5 9-5z M3 12l9 5 9-5 M3 17l9 5 9-5',
  clock: 'M12 7v5l3 2 M12 21a9 9 0 100-18 9 9 0 000 18z',
  ruler: 'M4 14l10-10 6 6-10 10z M8 10l2 2 M11 7l2 2 M5 13l2 2',
  settings:
    'M12 15a3 3 0 100-6 3 3 0 000 6z M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.65 1.65 0 004.6 15a1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06A1.65 1.65 0 009 4.6 1.65 1.65 0 0010 3.09V3a2 2 0 014 0v.09c0 .67.4 1.27 1 1.51a1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06c-.45.45-.58 1.15-.33 1.82.24.6.84 1 1.51 1H21a2 2 0 110 4h-.09c-.67 0-1.27.4-1.51 1z'
};

// -------------------------------------------------- Methods --------------------------------------------------
function flatIndex(result: SearchResult): number | undefined {
  return props.indexByKey.get(resultKey(result));
}
</script>

<template>
  <div class="search-group">
    <div class="search-group-label nc-eyebrow">{{ label }}</div>
    <button
      v-for="result in items"
      :id="`search-result-${flatIndex(result)}`"
      :key="result.id"
      class="search-result-row nc-row-hover"
      :class="{ 'is-active': flatIndex(result) === activeIndex }"
      :data-flat-index="flatIndex(result)"
      role="option"
      :aria-selected="flatIndex(result) === activeIndex"
      @click="emit('select', result)"
      @mouseenter="emit('activate', flatIndex(result) ?? -1)"
    >
      <svg
        class="search-result-icon"
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path :d="ICON_PATHS[icon]" />
      </svg>
      <div class="search-result-text">
        <div class="search-result-name">{{ result.name }}</div>
        <div v-if="result.workspaceName" class="search-result-sub nc-mono">
          {{ result.workspaceName }}
        </div>
      </div>
      <span
        v-if="result.updatedAt"
        class="search-result-time nc-mono"
        :title="new Date(result.updatedAt).toLocaleString()"
      >
        {{ relativeTimeShort(result.updatedAt) }}
      </span>
    </button>
  </div>
</template>

<style scoped>
.search-group {
  margin-bottom: 12px;
}

.search-group-label {
  padding: 6px 10px 4px;
}

.search-result-row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 6px;
  border: none;
  background: transparent;
  cursor: pointer;
  text-align: left;
  font: inherit;
  color: var(--fg);
  transition: background 0.1s;
}
.search-result-row:hover,
.search-result-row.is-active {
  background: var(--bg-hover);
}

.search-result-icon {
  color: var(--fg-subtle);
  flex-shrink: 0;
}

.search-result-text {
  flex: 1;
  min-width: 0;
}

.search-result-name {
  font-size: 13.5px;
  color: var(--fg);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-result-sub {
  font-size: 11px;
  color: var(--fg-subtle);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-top: 1px;
}

.search-result-time {
  font-size: 11px;
  color: var(--fg-subtle);
  white-space: nowrap;
  flex-shrink: 0;
}
</style>
