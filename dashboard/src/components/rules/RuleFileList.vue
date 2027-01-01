<script setup lang="ts">
// types
import type { WorkspaceRuleFileSummary } from '@/@types/index';

// -------------------------------------------------- Props --------------------------------------------------

defineProps<{
  files: WorkspaceRuleFileSummary[];
  selectedFilename: string | null;
}>();

// -------------------------------------------------- Emits --------------------------------------------------

const emit = defineEmits<{
  select: [filename: string];
  rename: [filename: string];
  delete: [filename: string];
}>();
</script>

<template>
  <aside class="rounded-lg border border-fg/10 bg-fg/[0.02] overflow-hidden">
    <div
      class="px-3 py-2 border-b border-fg/10 text-xs font-medium text-text-muted uppercase tracking-wide"
    >
      Rule files
    </div>
    <ul class="divide-y divide-fg/10">
      <li v-for="file in files" :key="file.filename" class="flex items-center gap-1 group">
        <button
          type="button"
          class="flex-1 min-w-0 flex items-center gap-2 px-3 py-2.5 text-left text-sm transition-colors"
          :class="
            file.filename === selectedFilename
              ? 'bg-primary/10 text-text-primary'
              : 'text-text-muted hover:text-text-primary hover:bg-fg/[0.04]'
          "
          @click="emit('select', file.filename)"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="select-none shrink-0"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
          <span class="flex-1 min-w-0 truncate">
            {{ file.label || file.filename }}
          </span>
        </button>
        <div class="flex items-center shrink-0">
          <button
            type="button"
            class="p-1.5 text-text-muted hover:text-text-primary rounded transition-colors"
            title="Rename file"
            aria-label="Rename file"
            @click.stop="emit('rename', file.filename)"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="select-none"><path d="M11 4H5a2 2 0 00-2 2v13a2 2 0 002 2h13a2 2 0 002-2v-6"/><path d="M18.5 2.5a2.12 2.12 0 013 3L12 15l-4 1 1-4z"/></svg>
          </button>
          <button
            type="button"
            class="p-1.5 text-text-muted hover:text-destructive rounded transition-colors"
            title="Delete file"
            aria-label="Delete file"
            @click.stop="emit('delete', file.filename)"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="select-none"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg>
          </button>
        </div>
      </li>
    </ul>
  </aside>
</template>
