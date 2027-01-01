<script setup lang="ts">
/**
 * Chat composer: prompt textarea (autosize + compact mobile layout), mode
 * picker, attachments, prompt queue, model/config controls row.
 * Extracted from SessionChat.vue.
 */

// node_modules
import { computed, nextTick, ref } from 'vue';
import {
  Bug,
  ChevronDown,
  Infinity as InfinityIcon,
  ListChecks,
  ListTodo,
  MessageSquare
} from 'lucide-vue-next';

// components
import ChatComposerControls from '@/components/chat/ChatComposerControls.vue';
import ChatComposerQueue from '@/components/chat/ChatComposerQueue.vue';
import ChatComposerSendButton from '@/components/chat/ChatComposerSendButton.vue';

// composables
import { useDismissableMenu } from '@/composables/useDismissableMenu';
import { usePromptAutosize } from '@/composables/usePromptAutosize';
import { usePromptHistory } from '@/composables/usePromptHistory';

// lib
import { isSendOnEnter } from '@/lib/sendOnEnter';
import type { OfflinePrompt } from '@/lib/offlinePrompts';

// types
import type {
  AgentConfigOption,
  AgentModeOption,
  AgentModelOption,
  AgentThinkingOptionGroup,
  AgentType,
  ApprovalPolicy,
  ChatQueueItem
} from '@/@types/index';

// -------------------------------------------------- Types --------------------------------------------------

export interface PendingAttachment {
  filename: string;
  displayName: string;
  dataUrl: string;
  serverPath: string;
  isImage: boolean;
}

// -------------------------------------------------- Props --------------------------------------------------

const props = withDefaults(
  defineProps<{
    bIsStreaming: boolean;
    bWsConnected: boolean;
    queuedPrompts: ChatQueueItem[];
    /** Sent while disconnected; go out once the connection is back. */
    offlinePrompts?: OfflinePrompt[];
    // mode
    modeOptions: AgentModeOption[];
    displaySessionMode: string;
    selectedModeLabel: string;
    selectedModeIcon: 'plan' | 'debug' | 'multi' | 'ask' | 'agent';
    bModesLoading: boolean;
    bSavingSessionMode: boolean;
    // model / config
    agentType?: AgentType | null;
    modelSelection: string;
    modelOptions: AgentModelOption[];
    thinkingOptions: AgentThinkingOptionGroup | null;
    thinkingValue?: string | null;
    bModelsLoading: boolean;
    bSavingModelSelection: boolean;
    bSelectedModelMissing: boolean;
    agentConfigOptions: AgentConfigOption[];
    agentConfigDisplayValue: (option: AgentConfigOption) => string;
    bConfigLoading: boolean;
    bSavingSessionConfig: boolean;
    hideThinkingOutput: boolean;
    hideToolCalls: boolean;
    approvalPolicy: ApprovalPolicy;
    bSavingApprovalPolicy: boolean;
    bMdUp: boolean;
    bUploadingImage: boolean;
    /** Chat has history to hand off ("Continue in new chat"). */
    bCanContinueInNewChat?: boolean;
    /** Handoff summary is being written; the new chat opens when it's done. */
    bHandoffPending?: boolean;
    /** Earlier prompts of the session (oldest → newest), recalled with ArrowUp/ArrowDown. */
    promptHistory?: string[];
  }>(),
  {
    agentType: null,
    thinkingValue: null,
    approvalPolicy: 'ask',
    bSavingApprovalPolicy: false,
    hideToolCalls: false,
    bCanContinueInNewChat: false,
    bHandoffPending: false,
    offlinePrompts: () => [],
    promptHistory: () => []
  }
);

// -------------------------------------------------- Emits --------------------------------------------------

const emit = defineEmits<{
  (e: 'send', payload: { text: string; imagePaths: string[] }): void;
  (e: 'continueInNewChat', payload: { text: string; imagePaths: string[] }): void;
  (e: 'cancel'): void;
  (e: 'pushQueue', id: string): void;
  (e: 'deleteQueue', id: string): void;
  (e: 'deleteOfflinePrompt', id: string): void;
  (e: 'editQueue', id: string, text: string): void;
  (e: 'selectMode', id: string): void;
  (e: 'configChange', id: string, value: string): void;
  (e: 'modelUpdate', value: string): void;
  (e: 'thinkingUpdate', value: string): void;
  (e: 'hideThinkingToggle', checked: boolean): void;
  (e: 'hideToolCallsToggle', checked: boolean): void;
  (e: 'approvalPolicyChange', policy: ApprovalPolicy): void;
  (e: 'lightbox', src: string): void;
  (e: 'uploadFiles', files: File[]): void;
}>();

// -------------------------------------------------- Refs --------------------------------------------------

const promptText = defineModel<string>('promptText', { default: '' });
const pendingImages = defineModel<PendingAttachment[]>('pendingImages', { default: () => [] });

const textareaEl = ref<HTMLTextAreaElement | null>(null);
const promptInputBoxRef = ref<HTMLElement | null>(null);
const fileInputEl = ref<HTMLInputElement | null>(null);
const sendButtonRef = ref<InstanceType<typeof ChatComposerSendButton>>();
const controlsRef = ref<InstanceType<typeof ChatComposerControls>>();

const {
  menuRef: modeMenuRef,
  bMenuOpen: bModeMenuOpen,
  toggleMenu: openModeMenu,
  closeMenu: closeModeMenu
} = useDismissableMenu();

const { bPromptUseCompactMultiline, resizeTextarea, observePromptInputBox } = usePromptAutosize({
  promptText,
  textareaEl,
  promptInputBoxRef
});

const { resetHistoryNavigation, onArrowUpKeydown, onArrowDownKeydown } = usePromptHistory({
  promptText,
  textareaEl,
  history: () => props.promptHistory,
  onTextApplied: resizeTextarea
});

// -------------------------------------------------- Computed --------------------------------------------------

const promptPlaceholder = computed(() => {
  if (props.bIsStreaming) return 'Type your next message…';
  if (props.bMdUp) {
    if (isSendOnEnter()) {
      return 'Type a message… (Enter to send, Ctrl+Enter for newline)';
    }
    return 'Type a message… (Ctrl+Enter to send, Enter for newline)';
  }
  return 'Type a message…';
});

const bHasDraft = computed(
  () => promptText.value.trim().length > 0 || pendingImages.value.length > 0
);

// -------------------------------------------------- Methods --------------------------------------------------

function send(): void {
  const text = promptText.value.trim();
  const imagePaths = pendingImages.value.map((img) => img.serverPath);
  if (!text && imagePaths.length === 0) {
    return;
  }
  emit('send', { text, imagePaths });
  resetHistoryNavigation();
  promptText.value = '';
  pendingImages.value = [];
  void nextTick(() => textareaEl.value?.focus());
}

function continueInNewChat(): void {
  // The parent clears the draft once the handoff starts and restores it on failure.
  emit('continueInNewChat', {
    text: promptText.value.trim(),
    imagePaths: pendingImages.value.map((img) => img.serverPath)
  });
}

function onKeydown(e: KeyboardEvent): void {
  if (e.isComposing) {
    return;
  }
  if (e.shiftKey || e.altKey) {
    return;
  }
  const bModifier = e.ctrlKey || e.metaKey;
  // Enter-to-send: Ctrl/Cmd+Enter inserts a newline (textarea default).
  // Ctrl+Enter-to-send: plain Enter inserts a newline.
  if (isSendOnEnter() ? bModifier : !bModifier) {
    return;
  }
  e.preventDefault();
  send();
}

// Esc in the prompt stops the agent, unless it is closing an open menu (each menu closes itself on Esc).
function onEscapeKeydown(e: KeyboardEvent): void {
  if (e.isComposing || !props.bIsStreaming) return;
  if (bModeMenuOpen.value || controlsRef.value?.bMenuOpen || sendButtonRef.value?.bMenuOpen) {
    return;
  }
  e.preventDefault();
  emit('cancel');
}

function onPaste(e: ClipboardEvent): void {
  const items = e.clipboardData?.items;
  if (!items) return;

  const files: File[] = [];
  for (const item of Array.from(items)) {
    if (!item.type.startsWith('image/')) continue;
    const file = item.getAsFile();
    if (file) files.push(file);
  }
  if (files.length > 0) {
    e.preventDefault();
    emit('uploadFiles', files);
  }
}

function onAttachClick(): void {
  fileInputEl.value?.click();
}

function onFileChange(e: Event): void {
  const input = e.target as HTMLInputElement;
  const files = input.files;
  if (files && files.length > 0) {
    emit('uploadFiles', Array.from(files));
  }
  // allow selecting the same file again
  input.value = '';
}

function selectMode(id: string): void {
  closeModeMenu();
  emit('selectMode', id);
}

defineExpose({
  focus: () => textareaEl.value?.focus(),
  resizeTextarea,
  observePromptInputBox
});
</script>

<template>
  <div class="pt-2 pb-3 border-t border-fg/10 flex flex-col gap-2 shrink-0">
    <ChatComposerQueue
      :queued-prompts="queuedPrompts"
      :offline-prompts="offlinePrompts"
      @push-queue="(id) => emit('pushQueue', id)"
      @delete-queue="(id) => emit('deleteQueue', id)"
      @delete-offline-prompt="(id) => emit('deleteOfflinePrompt', id)"
      @edit-queue="(id, text) => emit('editQueue', id, text)"
    />

    <!-- Pending attachment previews -->
    <div v-if="pendingImages.length > 0 || bUploadingImage" class="flex flex-wrap gap-2 pb-1 px-2">
      <div v-for="(attachment, i) in pendingImages" :key="i" class="relative shrink-0">
        <img
          v-if="attachment.isImage"
          :src="attachment.dataUrl"
          class="h-16 w-16 object-cover rounded-lg border border-fg/10 cursor-pointer"
          title="View full size"
          @click="emit('lightbox', attachment.dataUrl)"
        />
        <div
          v-else
          class="flex h-16 max-w-[10rem] items-center gap-1.5 rounded-lg border border-fg/10 bg-fg/[0.06] px-2 text-xs text-text-primary"
          :title="attachment.displayName"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 text-text-muted" aria-hidden="true"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
          <span class="truncate">{{ attachment.displayName }}</span>
        </div>
        <button
          type="button"
          aria-label="Remove attachment"
          class="absolute -top-1.5 -right-1.5 w-5 h-5 bg-destructive text-on-accent rounded-full text-xs flex items-center justify-center leading-none shadow-sm"
          @click.stop="pendingImages.splice(i, 1)"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <div
        v-if="bUploadingImage"
        class="h-16 w-16 rounded-lg border border-fg/10 bg-fg/[0.06] flex items-center justify-center shrink-0"
      >
        <span
          class="w-4 h-4 border-2 border-surface border-t-primary rounded-full animate-spin inline-block"
        ></span>
      </div>
    </div>

    <!-- Input row -->
    <div class="flex items-end gap-2 px-2">
      <div
        ref="promptInputBoxRef"
        class="prompt-input-box flex-1 min-w-0 min-h-[44px] rounded-md border border-fg/10 bg-fg/[0.06] pl-1 pr-1 transition-colors focus-within:border-primary/50"
        :class="{ 'prompt-input-box--multiline': bPromptUseCompactMultiline }"
      >
        <div
          ref="modeMenuRef"
          class="prompt-mode relative ml-0.5 shrink-0"
          :class="bPromptUseCompactMultiline ? 'mb-0.5' : 'mb-[6px]'"
          :title="`Mode: ${selectedModeLabel}`"
        >
          <button
            type="button"
            class="flex h-7 max-w-[136px] items-center gap-1.5 rounded-full border border-fg/[0.08] bg-fg/[0.08] px-2 text-xs font-medium leading-none text-text-primary transition-colors hover:bg-fg/[0.12] focus:border-primary/40 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="bIsStreaming || bModesLoading || bSavingSessionMode"
            :aria-expanded="bModeMenuOpen"
            aria-haspopup="menu"
            aria-label="Select session mode"
            @click.stop="openModeMenu"
          >
            <ListChecks v-if="selectedModeIcon === 'plan'" :size="14" :stroke-width="1.8" class="shrink-0" aria-hidden="true" />
            <Bug v-else-if="selectedModeIcon === 'debug'" :size="14" :stroke-width="1.8" class="shrink-0" aria-hidden="true" />
            <ListTodo v-else-if="selectedModeIcon === 'multi'" :size="14" :stroke-width="1.8" class="shrink-0" aria-hidden="true" />
            <MessageSquare v-else-if="selectedModeIcon === 'ask'" :size="14" :stroke-width="1.8" class="shrink-0" aria-hidden="true" />
            <InfinityIcon v-else :size="14" :stroke-width="1.8" class="shrink-0" aria-hidden="true" />
            <span class="min-w-0 truncate">{{ selectedModeLabel }}</span>
            <ChevronDown :size="13" :stroke-width="1.8" class="shrink-0 opacity-70" aria-hidden="true" />
          </button>
          <div
            v-if="bModeMenuOpen"
            class="absolute left-0 bottom-full z-50 mb-1 min-w-[128px] overflow-hidden rounded-lg border border-border bg-surface py-1 shadow-lg"
            role="menu"
            @click.stop
          >
            <button
              v-for="mode in modeOptions"
              :key="mode.id"
              type="button"
              class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-text-primary transition-colors hover:bg-fg/[0.08]"
              :class="mode.id === displaySessionMode ? 'bg-fg/[0.08]' : ''"
              role="menuitem"
              @click="selectMode(mode.id)"
            >
              <ListChecks v-if="mode.id.toLowerCase().includes('plan')" :size="14" :stroke-width="1.8" class="shrink-0 text-text-muted" aria-hidden="true" />
              <Bug v-else-if="mode.id.toLowerCase().includes('debug')" :size="14" :stroke-width="1.8" class="shrink-0 text-text-muted" aria-hidden="true" />
              <ListTodo v-else-if="mode.id.toLowerCase().includes('multi')" :size="14" :stroke-width="1.8" class="shrink-0 text-text-muted" aria-hidden="true" />
              <MessageSquare v-else-if="mode.id.toLowerCase().includes('ask')" :size="14" :stroke-width="1.8" class="shrink-0 text-text-muted" aria-hidden="true" />
              <InfinityIcon v-else :size="14" :stroke-width="1.8" class="shrink-0 text-text-muted" aria-hidden="true" />
              <span class="min-w-0 truncate">{{ mode.label }}</span>
            </button>
          </div>
        </div>
        <textarea
          ref="textareaEl"
          v-model="promptText"
          :placeholder="promptPlaceholder"
          rows="1"
          aria-label="Message"
          class="prompt-textarea w-full min-w-0 resize-none bg-transparent text-text-primary placeholder-text-muted text-sm px-2 py-1.5 leading-5 rounded-none border-0 shadow-none focus:outline-none focus:ring-0 box-border"
          style="height: 32px; max-height: 160px; overflow-y: auto"
          @keydown.enter="onKeydown"
          @keydown.esc="onEscapeKeydown"
          @keydown.up="onArrowUpKeydown"
          @keydown.down="onArrowDownKeydown"
          @input="resetHistoryNavigation"
          @paste="onPaste"
        ></textarea>
        <button
          type="button"
          :disabled="bIsStreaming"
          title="Attach file"
          aria-label="Attach file"
          class="prompt-attach button is-transparent is-icon h-[36px]! px-0! aspect-square! shrink-0"
          :class="bPromptUseCompactMultiline ? 'mb-0.5' : 'mb-[3px]'"
          @click="onAttachClick"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" class="select-none" aria-hidden="true"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/></svg>
        </button>
      </div>
      <input
        ref="fileInputEl"
        type="file"
        multiple
        class="hidden"
        @change="onFileChange"
      />
      <ChatComposerSendButton
        ref="sendButtonRef"
        :b-is-streaming="bIsStreaming"
        :b-ws-connected="bWsConnected"
        :b-has-draft="bHasDraft"
        :b-can-continue-in-new-chat="bCanContinueInNewChat"
        :b-handoff-pending="bHandoffPending"
        @send="send"
        @cancel="emit('cancel')"
        @continue-in-new-chat="continueInNewChat"
      />
    </div>

    <!-- Model / config controls -->
    <ChatComposerControls
      ref="controlsRef"
      :b-is-streaming="bIsStreaming"
      :agent-type="agentType"
      :model-selection="modelSelection"
      :model-options="modelOptions"
      :thinking-options="thinkingOptions"
      :thinking-value="thinkingValue"
      :b-models-loading="bModelsLoading"
      :b-saving-model-selection="bSavingModelSelection"
      :b-selected-model-missing="bSelectedModelMissing"
      :agent-config-options="agentConfigOptions"
      :agent-config-display-value="agentConfigDisplayValue"
      :b-config-loading="bConfigLoading"
      :b-saving-session-config="bSavingSessionConfig"
      :hide-thinking-output="hideThinkingOutput"
      :hide-tool-calls="hideToolCalls"
      :approval-policy="approvalPolicy"
      :b-saving-approval-policy="bSavingApprovalPolicy"
      @config-change="(id, value) => emit('configChange', id, value)"
      @model-update="(v) => emit('modelUpdate', v)"
      @thinking-update="(v) => emit('thinkingUpdate', v)"
      @hide-thinking-toggle="(checked) => emit('hideThinkingToggle', checked)"
      @hide-tool-calls-toggle="(checked) => emit('hideToolCallsToggle', checked)"
      @approval-policy-change="(policy) => emit('approvalPolicyChange', policy)"
    />
  </div>
</template>

<style scoped>
.prompt-input-box {
  display: grid;
  align-items: end;
  gap: 0.25rem;
  grid-template-columns: auto 1fr auto;
  grid-template-rows: auto;
}

.prompt-input-box:not(.prompt-input-box--multiline) .prompt-mode {
  grid-column: 1;
  grid-row: 1;
}

.prompt-input-box:not(.prompt-input-box--multiline) .prompt-textarea {
  grid-column: 2;
  grid-row: 1;
  align-self: center;
}

.prompt-input-box:not(.prompt-input-box--multiline) .prompt-attach {
  grid-column: 3;
  grid-row: 1;
}

.prompt-input-box--multiline {
  grid-template-columns: auto 1fr auto;
  grid-template-rows: auto auto;
}

.prompt-input-box--multiline .prompt-textarea {
  grid-column: 1 / -1;
  grid-row: 1;
  align-self: start;
}

.prompt-input-box--multiline .prompt-mode {
  grid-column: 1;
  grid-row: 2;
}

.prompt-input-box--multiline .prompt-attach {
  grid-column: 3;
  grid-row: 2;
  align-self: end;
}
</style>
