<script setup lang="ts">
// types
import type { RoleTemplate } from '@/@types/index';
import type { NewRuleMode } from '@/composables/useNewRuleDialog';

// -------------------------------------------------- Props --------------------------------------------------

defineProps<{
  templates: RoleTemplate[];
  bTemplatesLoading: boolean;
  templatesError: string | null;
  bCreating: boolean;
  error: string | null;
}>();

const mode = defineModel<NewRuleMode>('mode', { required: true });
const filename = defineModel<string>('filename', { required: true });
const selectedTemplateId = defineModel<string | null>('selectedTemplateId', { required: true });

// -------------------------------------------------- Emits --------------------------------------------------

const emit = defineEmits<{
  close: [];
  create: [];
  'new-template': [];
}>();
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    @click.self="emit('close')"
  >
    <div
      class="bg-bg border border-fg/20 rounded-lg shadow-xl max-w-lg w-full p-4"
      role="dialog"
      aria-labelledby="new-rule-title"
    >
      <h2 id="new-rule-title" class="text-sm font-medium text-text-primary mb-3">
        New rule file
      </h2>
      <p class="text-xs text-text-muted mb-3">
        Create a basic rule file or start from a template you configured under
        <RouterLink
          :to="{ name: 'settings', query: { tab: 'templates' } }"
          class="font-semibold text-primary hover:underline"
          >Settings → Templates</RouterLink
        >.
      </p>

      <!-- Mode toggle -->
      <div class="flex items-center gap-2 mb-4">
        <button
          type="button"
          class="px-3 py-1.5 text-xs rounded-full border transition-colors"
          :class="
            mode === 'blank'
              ? 'bg-primary/10 text-primary border-primary/40'
              : 'text-text-muted border-fg/20 hover:text-text-primary hover:border-fg/40'
          "
          @click="mode = 'blank'"
        >
          Basic rule
        </button>
        <button
          type="button"
          class="px-3 py-1.5 text-xs rounded-full border transition-colors"
          :class="
            mode === 'template'
              ? 'bg-primary/10 text-primary border-primary/40'
              : 'text-text-muted border-fg/20 hover:text-text-primary hover:border-fg/40'
          "
          @click="mode = 'template'"
        >
          From template
        </button>
      </div>

      <!-- Filename -->
      <div class="mb-3">
        <label class="block text-xs font-medium text-text-muted mb-1"> Filename </label>
        <input
          v-model="filename"
          type="text"
          class="w-full bg-surface border border-fg/15 rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10"
          placeholder="e.g. project-guidelines.mdc"
        />
      </div>

      <!-- Template selection -->
      <div v-if="mode === 'template'" class="mb-3 space-y-2">
        <label class="block text-xs font-medium text-text-muted"> Template </label>
        <div v-if="bTemplatesLoading" class="text-xs text-text-muted">Loading templates…</div>
        <div v-else-if="templatesError" class="text-xs text-destructive">
          {{ templatesError }}
        </div>
        <div v-else-if="templates.length === 0" class="text-xs text-text-muted">
          No templates yet. Create one with the button below.
        </div>
        <div class="flex items-center justify-end gap-3">
          <RouterLink
            :to="{ name: 'settings', query: { tab: 'templates' } }"
            class="text-xs text-primary hover:underline"
            >Manage templates →</RouterLink
          >
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-text-muted border border-fg/20 rounded-lg hover:text-text-primary hover:border-fg/35 hover:bg-fg/[0.04] transition-colors"
            @click="emit('new-template')"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="select-none"><path d="M12 5v14M5 12h14"/></svg>
            New template
          </button>
        </div>
        <select
          v-if="!bTemplatesLoading && !templatesError && templates.length > 0"
          v-model="selectedTemplateId"
          class="w-full bg-surface border border-fg/15 rounded-lg px-3 py-2 text-sm text-text-primary outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10"
        >
          <option disabled value="">Select a template…</option>
          <option v-for="tpl in templates" :key="tpl.id" :value="tpl.id">
            {{ tpl.name }}
          </option>
        </select>
      </div>

      <p v-if="error" class="text-xs text-destructive mb-2">
        {{ error }}
      </p>

      <div class="flex items-center justify-end gap-2 mt-2">
        <button
          type="button"
          class="px-3 py-1.5 text-sm text-text-muted hover:text-text-primary hover:bg-fg/[0.06] rounded-lg transition-colors"
          :disabled="bCreating"
          @click="emit('close')"
        >
          Cancel
        </button>
        <button
          type="button"
          class="px-3 py-1.5 text-sm font-medium text-on-accent bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center gap-1"
          :disabled="
            bCreating ||
            !filename.trim() ||
            (mode === 'template' && !selectedTemplateId)
          "
          @click="emit('create')"
        >
          <span
            v-if="bCreating"
            class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"
          />
          Create
        </button>
      </div>
    </div>
  </div>
</template>
