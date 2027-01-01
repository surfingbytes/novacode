<script setup lang="ts">
/**
 * Controls row under the composer input: agent config selects, model picker,
 * approval policy menu and the thinking / tool-call visibility toggles.
 * Extracted from ChatComposer.vue.
 */

// node_modules
import { Lightbulb, Shield, Wrench } from 'lucide-vue-next';

// components
import AgentModelPicker from '@/components/AgentModelPicker.vue';
import UiSelectMenu, { type SelectMenuOption } from '@/components/ui/UiSelectMenu.vue';

// composables
import { useDismissableMenu } from '@/composables/useDismissableMenu';

// types
import type {
  AgentConfigOption,
  AgentModelOption,
  AgentThinkingOptionGroup,
  AgentType,
  ApprovalPolicy
} from '@/@types/index';

// -------------------------------------------------- Props --------------------------------------------------

const props = defineProps<{
  bIsStreaming: boolean;
  agentType: AgentType | null;
  modelSelection: string;
  modelOptions: AgentModelOption[];
  thinkingOptions: AgentThinkingOptionGroup | null;
  thinkingValue: string | null;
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
}>();

// -------------------------------------------------- Emits --------------------------------------------------

const emit = defineEmits<{
  (e: 'configChange', id: string, value: string): void;
  (e: 'modelUpdate', value: string): void;
  (e: 'thinkingUpdate', value: string): void;
  (e: 'hideThinkingToggle', checked: boolean): void;
  (e: 'hideToolCallsToggle', checked: boolean): void;
  (e: 'approvalPolicyChange', policy: ApprovalPolicy): void;
}>();

// -------------------------------------------------- Refs --------------------------------------------------

const {
  menuRef: approvalMenuRef,
  bMenuOpen: bApprovalMenuOpen,
  toggleMenu: openApprovalMenu,
  closeMenu: closeApprovalMenu
} = useDismissableMenu();

const approvalPolicyOptions: Array<{ id: ApprovalPolicy; label: string; description: string }> = [
  { id: 'ask', label: 'Ask', description: 'Prompt before tool actions' },
  { id: 'allow_all', label: 'Allow all', description: 'Auto-approve tool actions' }
];

// -------------------------------------------------- Methods --------------------------------------------------

function configMenuOptions(cfg: AgentConfigOption): SelectMenuOption[] {
  return cfg.options.map((option) => ({ value: option.value, label: option.label }));
}

function selectApprovalPolicy(policy: ApprovalPolicy): void {
  closeApprovalMenu();
  if (policy === props.approvalPolicy) return;
  emit('approvalPolicyChange', policy);
}

defineExpose({
  /** Whether the approval policy menu is open. */
  bMenuOpen: bApprovalMenuOpen
});
</script>

<template>
  <div class="px-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] leading-none">
    <div class="flex min-w-0 flex-nowrap items-center gap-1.5 sm:gap-3">
      <label
        v-for="cfg in agentConfigOptions"
        :key="cfg.id"
        class="flex min-w-0 items-center gap-1"
      >
        <span class="hidden shrink-0 text-[9px] font-medium uppercase tracking-wide text-text-muted sm:inline">{{ cfg.label }}</span>
        <UiSelectMenu
          :model-value="agentConfigDisplayValue(cfg)"
          :options="configMenuOptions(cfg)"
          :disabled="bIsStreaming || bConfigLoading || bSavingSessionConfig"
          :aria-label="cfg.label"
          button-class="w-[4.75rem] sm:w-24"
          @update:model-value="(v) => emit('configChange', cfg.id, v)"
        />
      </label>
      <AgentModelPicker
        :model-value="modelSelection"
        :agent-type="agentType"
        :model-options="modelOptions"
        :thinking-options="thinkingOptions"
        :thinking-value="thinkingOptions ? thinkingValue : null"
        :disabled="bIsStreaming || bModelsLoading || bSavingModelSelection || bSavingSessionConfig"
        variant="compact"
        @update:model-value="(v) => emit('modelUpdate', v)"
        @update:thinking-value="(v) => emit('thinkingUpdate', v)"
      />
    </div>
    <div class="ml-auto flex items-center gap-2">
      <div ref="approvalMenuRef" class="relative">
        <button
          type="button"
          class="flex h-5 items-center gap-1 rounded px-0.5 text-[11px] transition-colors"
          :class="
            approvalPolicy === 'allow_all'
              ? 'text-warning hover:text-warning/80'
              : 'text-text-muted hover:text-text-primary'
          "
          :disabled="bSavingApprovalPolicy"
          :aria-expanded="bApprovalMenuOpen"
          aria-haspopup="menu"
          :aria-label="
            approvalPolicy === 'allow_all'
              ? 'Approval policy: Allow all'
              : 'Approval policy: Ask'
          "
          :title="
            approvalPolicy === 'allow_all'
              ? 'Auto-approve tool actions'
              : 'Prompt before tool actions'
          "
          @click.stop="openApprovalMenu"
        >
          <Shield :size="14" :stroke-width="1.8" aria-hidden="true" />
          <span>{{ approvalPolicy === 'allow_all' ? 'Allow all' : 'Ask' }}</span>
        </button>
        <div
          v-if="bApprovalMenuOpen"
          class="absolute right-0 bottom-full z-50 mb-1 min-w-[168px] overflow-hidden rounded-lg border border-border bg-surface py-1 shadow-lg"
          role="menu"
          @click.stop
        >
          <button
            v-for="option in approvalPolicyOptions"
            :key="option.id"
            type="button"
            class="flex w-full flex-col items-start gap-0.5 px-3 py-1.5 text-left transition-colors hover:bg-fg/[0.08]"
            :class="option.id === approvalPolicy ? 'bg-fg/[0.08]' : ''"
            role="menuitem"
            @click="selectApprovalPolicy(option.id)"
          >
            <span class="text-sm text-text-primary">{{ option.label }}</span>
            <span class="text-[10px] leading-tight text-text-muted">{{ option.description }}</span>
          </button>
        </div>
      </div>
      <button
        type="button"
        class="flex h-5 items-center gap-1 rounded px-0.5 text-[11px] transition-colors"
        :class="
          !hideThinkingOutput
            ? 'text-warning hover:text-warning/80'
            : 'text-text-muted hover:text-text-primary'
        "
        :aria-pressed="!hideThinkingOutput"
        :aria-label="hideThinkingOutput ? 'Show thinking process' : 'Hide thinking process'"
        :title="hideThinkingOutput ? 'Show thinking process' : 'Hide thinking process'"
        @click="emit('hideThinkingToggle', !hideThinkingOutput)"
      >
        <Lightbulb
          :size="14"
          :stroke-width="1.8"
          :fill="!hideThinkingOutput ? 'currentColor' : 'none'"
          aria-hidden="true"
        />
        <span>Thinking</span>
      </button>
      <button
        type="button"
        class="flex h-5 items-center gap-1 rounded px-0.5 text-[11px] transition-colors"
        :class="
          !hideToolCalls
            ? 'text-warning hover:text-warning/80'
            : 'text-text-muted hover:text-text-primary'
        "
        :aria-pressed="!hideToolCalls"
        :aria-label="hideToolCalls ? 'Show tool calls' : 'Hide tool calls'"
        :title="hideToolCalls ? 'Show tool calls' : 'Hide tool calls'"
        @click="emit('hideToolCallsToggle', !hideToolCalls)"
      >
        <Wrench
          :size="14"
          :stroke-width="1.8"
          :fill="!hideToolCalls ? 'currentColor' : 'none'"
          aria-hidden="true"
        />
        <span>Tools</span>
      </button>
    </div>
    <span v-if="bSelectedModelMissing" class="w-full text-[10px] text-warning">
      Saved model not found: {{ modelSelection }}
    </span>
  </div>
</template>
