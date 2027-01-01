<script setup lang="ts">
// -------------------------------------------------- Props --------------------------------------------------

defineProps<{
  /** Current name of the file being renamed. */
  filename: string;
  bRenaming: boolean;
  error: string | null;
}>();

const newFilename = defineModel<string>('newFilename', { required: true });

// -------------------------------------------------- Emits --------------------------------------------------

const emit = defineEmits<{
  cancel: [];
  submit: [];
}>();
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    @click.self="emit('cancel')"
  >
    <div
      class="bg-bg border border-fg/20 rounded-lg shadow-xl max-w-md w-full p-4"
      role="dialog"
      aria-labelledby="rename-title"
    >
      <h2 id="rename-title" class="text-sm font-medium text-text-primary mb-3">
        Rename rule file
      </h2>
      <p class="text-xs text-text-muted mb-2">
        Current: <span class="font-mono">{{ filename }}</span>
      </p>
      <input
        v-model="newFilename"
        type="text"
        class="w-full bg-surface border border-fg/15 rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 mb-3"
        placeholder="New filename"
        @keydown.enter.prevent="emit('submit')"
      />
      <p v-if="error" class="text-xs text-destructive mb-2">
        {{ error }}
      </p>
      <div class="flex items-center gap-2 justify-end">
        <button
          type="button"
          class="px-3 py-1.5 text-sm text-text-muted hover:text-text-primary hover:bg-fg/[0.06] rounded-lg transition-colors"
          :disabled="bRenaming"
          @click="emit('cancel')"
        >
          Cancel
        </button>
        <button
          type="button"
          class="px-3 py-1.5 text-sm font-medium text-on-accent bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center gap-1"
          :disabled="
            bRenaming || !newFilename.trim() || newFilename.trim() === filename
          "
          @click="emit('submit')"
        >
          <span
            v-if="bRenaming"
            class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"
          />
          Rename
        </button>
      </div>
    </div>
  </div>
</template>
