<script setup lang="ts">
// -------------------------------------------------- Props --------------------------------------------------

defineProps<{
  fileLabel: string;
  selectedFilename: string | null;
  bUnsavedChanges: boolean;
  bSaving: boolean;
  bContentLoading: boolean;
  saveError: string | null;
}>();

const content = defineModel<string>('content', { required: true });

// -------------------------------------------------- Emits --------------------------------------------------

const emit = defineEmits<{
  save: [];
}>();
</script>

<template>
  <section
    class="relative flex min-h-[20rem] flex-col overflow-hidden rounded-lg border border-fg/10 bg-fg/[0.02] p-4"
  >
    <header class="mb-3 flex items-center justify-between gap-2">
      <div class="min-w-0">
        <p class="text-sm font-medium text-text-primary truncate">
          {{ fileLabel || 'Select a rule file' }}
        </p>
        <p class="text-xs text-text-muted truncate">
          {{ selectedFilename }}
        </p>
      </div>
      <div class="flex items-center gap-2">
        <p v-if="bUnsavedChanges" class="hidden sm:block text-xs text-warning">
          Unsaved changes
        </p>
        <button
          type="button"
          class="px-3 py-1.5 text-xs font-medium text-on-accent bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center gap-1"
          :disabled="!bUnsavedChanges || bSaving || !selectedFilename"
          @click="emit('save')"
        >
          <span
            v-if="bSaving"
            class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"
          />
          <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="select-none"><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
          Save
        </button>
      </div>
    </header>

    <div class="relative min-h-[16rem] flex-1">
      <textarea
        v-model="content"
        :disabled="bContentLoading || !selectedFilename"
        rows="16"
        class="h-64 min-h-[16rem] w-full resize-y overflow-y-auto font-mono text-xs md:text-sm bg-surface border border-fg/15 rounded-lg px-3 py-2.5 text-text-primary placeholder:text-text-muted outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all"
        placeholder="Select a rule file from the list to view and edit its contents."
      />

      <div
        v-if="bContentLoading"
        class="absolute inset-0 bg-bg/40 flex items-center justify-center rounded-lg"
      >
        <div
          class="w-5 h-5 border-2 border-surface border-t-primary rounded-full animate-spin"
        />
      </div>
    </div>

    <p v-if="saveError" class="mt-2 text-xs text-destructive">
      {{ saveError }}
    </p>
  </section>
</template>
