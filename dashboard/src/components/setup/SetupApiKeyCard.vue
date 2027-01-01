<script setup lang="ts">
/**
 * Card of an API-key agent (Mistral Vibe, OpenCode, Codex) in the setup AI Agents step.
 * The default slot holds the description; saving and clearing are done by the parent.
 */

// -------------------------------------------------- Props --------------------------------------------------

defineProps<{
  title: string;
  placeholder: string;
  manageUrl?: string;
  error: string;
  bConfigured: boolean;
  bSaving: boolean;
  bClearing: boolean;
}>();

const apiKey = defineModel<string>('apiKey', { required: true });

// -------------------------------------------------- Emits --------------------------------------------------

const emit = defineEmits<{
  (e: 'save'): void;
  (e: 'clear'): void;
}>();
</script>

<template>
  <div class="bg-fg/[0.02] border border-fg/[0.07] rounded-xl p-5">
    <div class="flex items-start justify-between gap-4 mb-4">
      <div class="min-w-0">
        <p class="font-medium text-text-primary text-sm">{{ title }}</p>
        <p class="text-xs text-text-muted mt-1">
          <slot />
        </p>
      </div>
      <span
        class="inline-flex items-center text-xs px-2.5 py-1 rounded-full border flex-shrink-0 font-medium"
        :class="bConfigured
          ? 'bg-success/10 text-success border-success/20'
          : 'bg-warning/10 text-warning border-warning/20'"
      >
        <span class="w-1.5 h-1.5 rounded-full mr-1.5" :class="bConfigured ? 'bg-success' : 'bg-warning'"></span>
        {{ bConfigured ? 'Configured' : 'Not configured' }}
      </span>
    </div>

    <div v-if="!bConfigured" class="flex items-center gap-2">
      <div class="input-wrap flex-1">
        <span class="icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.778 7.778 5.5 5.5 0 017.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg></span>
        <input
          v-model="apiKey"
          type="password"
          :placeholder="placeholder"
          autocomplete="off"
          @keydown.enter="emit('save')"
        />
      </div>
      <button
        class="flex items-center gap-2 bg-primary hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-all shrink-0"
        :disabled="bSaving || !apiKey.trim()"
        @click="emit('save')"
      >
        <div v-if="bSaving" class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
        <span v-else>Save</span>
      </button>
    </div>

    <div v-else class="flex items-center gap-3">
      <button
        class="flex items-center gap-2 bg-fg/[0.05] hover:bg-fg/[0.09] disabled:opacity-50 disabled:cursor-not-allowed border border-fg/[0.1] text-text-primary text-sm font-medium px-4 py-2.5 rounded-lg transition-all"
        :disabled="bClearing"
        @click="emit('clear')"
      >
        <div v-if="bClearing" class="w-3.5 h-3.5 border-2 border-fg/30 border-t-fg rounded-full animate-spin"></div>
        Remove key
      </button>
      <a
        v-if="manageUrl"
        :href="manageUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="text-xs text-primary hover:text-primary-hover transition-colors"
      >Manage API keys &rarr;</a>
    </div>

    <p v-if="error" class="text-xs text-destructive mt-2">{{ error }}</p>
  </div>
</template>
