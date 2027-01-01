<script setup lang="ts">
// -------------------------------------------------- Props --------------------------------------------------

defineProps<{
  bCreating: boolean;
  error: string | null;
}>();

const name = defineModel<string>('name', { required: true });
const description = defineModel<string>('description', { required: true });
const content = defineModel<string>('content', { required: true });

// -------------------------------------------------- Emits --------------------------------------------------

const emit = defineEmits<{
  close: [];
  create: [];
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
      aria-labelledby="new-template-title"
    >
      <h2 id="new-template-title" class="text-sm font-medium text-text-primary mb-2">
        New rule template
      </h2>
      <p class="text-xs text-text-muted mb-3">
        Create a reusable template you can apply when creating rule files.
      </p>

      <div class="space-y-3">
        <div>
          <label class="block text-xs font-medium text-text-muted mb-1">Name</label>
          <input
            v-model="name"
            type="text"
            class="w-full bg-surface border border-fg/15 rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10"
            placeholder="e.g. TypeScript guardrails"
            :disabled="bCreating"
            @keydown.enter.prevent="emit('create')"
          />
        </div>
        <div>
          <label class="block text-xs font-medium text-text-muted mb-1">
            Description (optional)
          </label>
          <input
            v-model="description"
            type="text"
            class="w-full bg-surface border border-fg/15 rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10"
            placeholder="Short summary"
            :disabled="bCreating"
          />
        </div>
        <div>
          <label class="block text-xs font-medium text-text-muted mb-1">Content</label>
          <textarea
            v-model="content"
            rows="7"
            class="w-full font-mono bg-surface border border-fg/15 rounded-lg px-3 py-2 text-xs md:text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 resize-y"
            placeholder="Template content to prefill the new rule file."
            :disabled="bCreating"
          />
        </div>
      </div>

      <p v-if="error" class="text-xs text-destructive mt-3">
        {{ error }}
      </p>

      <div class="flex items-center justify-end gap-2 mt-4">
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
          :disabled="bCreating || !name.trim() || !content.trim()"
          @click="emit('create')"
        >
          <span
            v-if="bCreating"
            class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"
          />
          Create template
        </button>
      </div>
    </div>
  </div>
</template>
