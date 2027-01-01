<script setup lang="ts">
/**
 * Composer send controls: the Stop button shown next to a draft while streaming, the
 * primary send / queue / stop button and its "More send options" menu.
 * Extracted from ChatComposer.vue.
 */

// node_modules
import { computed } from 'vue';
import { ChevronDown, LoaderCircle, MessageSquarePlus } from 'lucide-vue-next';

// composables
import { useDismissableMenu } from '@/composables/useDismissableMenu';

// -------------------------------------------------- Props --------------------------------------------------

const props = defineProps<{
  bIsStreaming: boolean;
  bWsConnected: boolean;
  /** The prompt has text or attachments. */
  bHasDraft: boolean;
  /** Chat has history to hand off ("Continue in new chat"). */
  bCanContinueInNewChat: boolean;
  /** Handoff summary is being written; the new chat opens when it's done. */
  bHandoffPending: boolean;
}>();

// -------------------------------------------------- Emits --------------------------------------------------

const emit = defineEmits<{
  (e: 'send'): void;
  (e: 'cancel'): void;
  (e: 'continueInNewChat'): void;
}>();

// -------------------------------------------------- Refs --------------------------------------------------

const { menuRef: sendMenuRef, bMenuOpen: bSendMenuOpen, closeMenu: closeSendMenu } =
  useDismissableMenu();

// -------------------------------------------------- Computed --------------------------------------------------

const bPrimaryIsStop = computed(() => props.bIsStreaming && !props.bHasDraft);

// Sending works offline too: the prompt waits for the connection (offlinePrompts)
const bPrimaryDisabled = computed(() =>
  bPrimaryIsStop.value ? !props.bWsConnected : !props.bHasDraft
);

const bContinueInNewChatDisabled = computed(
  () =>
    !props.bWsConnected ||
    props.bIsStreaming ||
    props.bHandoffPending ||
    !props.bCanContinueInNewChat ||
    !props.bHasDraft
);

const continueInNewChatTitle = computed(() => {
  if (props.bHandoffPending) return 'Writing handoff summary…';
  if (!props.bCanContinueInNewChat) return 'Nothing to continue from yet';
  if (props.bIsStreaming) return 'Wait for the agent to finish';
  if (!props.bHasDraft) return 'Type the prompt for the new chat first';
  return 'Summarize this chat and send the prompt to a new chat with the same agent and model';
});

const primaryActionLabel = computed(() => {
  if (bPrimaryIsStop.value) {
    return 'Stop generating';
  }
  if (!props.bWsConnected) {
    return 'Send when reconnected';
  }
  if (props.bIsStreaming) {
    return 'Queue message';
  }
  return 'Send message';
});

// -------------------------------------------------- Methods --------------------------------------------------

function continueInNewChat(): void {
  closeSendMenu();
  if (bContinueInNewChatDisabled.value) return;
  emit('continueInNewChat');
}

function onPrimaryClick(): void {
  if (bPrimaryIsStop.value) {
    emit('cancel');
    return;
  }
  emit('send');
}

defineExpose({
  /** Whether the "More send options" menu is open. */
  bMenuOpen: bSendMenuOpen
});
</script>

<template>
  <button
    v-if="bIsStreaming && !bPrimaryIsStop"
    type="button"
    :disabled="!bWsConnected"
    aria-label="Stop"
    title="Stop (Esc)"
    class="button is-icon is-transparent !h-[44px] !w-[44px] !min-w-[44px] shrink-0 !rounded-md !p-0 !text-destructive hover:!bg-destructive/10"
    @click="emit('cancel')"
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
      class="select-none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <rect x="9" y="9" width="6" height="6" />
    </svg>
  </button>
  <div ref="sendMenuRef" class="relative flex shrink-0">
    <button
      type="button"
      :disabled="bPrimaryDisabled"
      :aria-label="primaryActionLabel"
      :title="primaryActionLabel"
      class="button is-icon !h-[44px] !w-[44px] !min-w-[44px] shrink-0 !rounded-md !rounded-r-none !p-0"
      :class="bPrimaryIsStop ? 'is-transparent !text-destructive hover:!bg-destructive/10' : 'is-primary'"
      @click="onPrimaryClick"
    >
      <svg
        v-if="bPrimaryIsStop"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="select-none"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <rect x="9" y="9" width="6" height="6" />
      </svg>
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
        class="select-none"
        aria-hidden="true"
      >
        <line x1="22" y1="2" x2="11" y2="13" />
        <polygon points="22 2 15 22 11 13 2 9 22 2" />
      </svg>
    </button>
    <button
      type="button"
      class="button is-icon !h-[44px] !w-[22px] !min-w-[22px] shrink-0 !rounded-md !rounded-l-none !p-0 border-l border-black/15"
      :class="bPrimaryIsStop ? 'is-transparent' : 'is-primary'"
      :disabled="!bWsConnected"
      :aria-expanded="bSendMenuOpen"
      aria-haspopup="menu"
      :aria-label="bHandoffPending ? 'Writing handoff summary…' : 'More send options'"
      :title="bHandoffPending ? 'Writing handoff summary…' : 'More send options'"
      @click.stop="bSendMenuOpen = !bSendMenuOpen"
    >
      <LoaderCircle v-if="bHandoffPending" :size="13" :stroke-width="2" class="animate-spin" aria-hidden="true" />
      <ChevronDown v-else :size="14" :stroke-width="1.8" aria-hidden="true" />
    </button>
    <div
      v-if="bSendMenuOpen"
      class="absolute right-0 bottom-full z-50 mb-1 w-max max-w-[260px] overflow-hidden rounded-lg border border-border bg-surface py-1 shadow-lg"
      role="menu"
      @click.stop
    >
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-text-primary transition-colors hover:bg-fg/[0.08] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
        role="menuitem"
        :disabled="bContinueInNewChatDisabled"
        :title="continueInNewChatTitle"
        @click="continueInNewChat"
      >
        <MessageSquarePlus :size="14" :stroke-width="1.8" class="shrink-0 self-start mt-0.5 text-text-muted" aria-hidden="true" />
        <span class="min-w-0">
          <span class="block">Continue in new chat</span>
          <span v-if="bContinueInNewChatDisabled" class="block text-xs text-text-muted">{{ continueInNewChatTitle }}</span>
        </span>
      </button>
    </div>
  </div>
</template>
