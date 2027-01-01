<script setup lang="ts">
// node_modules
import { computed, onMounted, watch } from 'vue';

// components
import ConfirmModal from '@/components/ConfirmModal.vue';
import ListPageSkeleton from '@/components/ui/ListPageSkeleton.vue';
import NewRuleModal from '@/components/rules/NewRuleModal.vue';
import NewRuleTemplateModal from '@/components/rules/NewRuleTemplateModal.vue';
import RenameRuleFileModal from '@/components/rules/RenameRuleFileModal.vue';
import RuleFileEditorPane from '@/components/rules/RuleFileEditorPane.vue';
import RuleFileList from '@/components/rules/RuleFileList.vue';

// composables
import { useNewRuleDialog } from '@/composables/useNewRuleDialog';
import { useRuleFiles } from '@/composables/useRuleFiles';

// -------------------------------------------------- Props --------------------------------------------------

const props = defineProps<{
  source: 'workspace' | 'global';
  workspaceId?: string;
  hideHeader?: boolean;
}>();

// -------------------------------------------------- Computed --------------------------------------------------

const bIsGlobal = computed(() => props.source === 'global');
const workspaceId = computed(() => props.workspaceId ?? '');
const pageTitle = computed(() => (bIsGlobal.value ? 'Global rules' : 'Cursor rules'));
const pageDescription = computed(() =>
  bIsGlobal.value
    ? 'These files are injected into every agent prompt, in every workspace. Workspace rules win when they conflict.'
    : 'View and edit workspace rules stored in .cursor/rules for this workspace.'
);
const skeletonLabel = computed(() =>
  bIsGlobal.value ? 'Loading global rules' : 'Loading workspace rules'
);
const blankRuleContent = computed(() =>
  bIsGlobal.value
    ? '# Global rules\n\nThese instructions apply to every workspace.\n'
    : '# Workspace rules\n\nDescribe your workspace rules here.'
);

// -------------------------------------------------- Composables --------------------------------------------------

const ruleFiles = useRuleFiles({
  bIsGlobal: () => bIsGlobal.value,
  workspaceId: () => workspaceId.value
});
const {
  files,
  bListLoading,
  listError,
  bRulesDirMissing,
  selectedFilename,
  bContentLoading,
  content,
  bSaving,
  saveError,
  successMessage,
  bShowDiscardConfirm,
  fileToDelete,
  bDeleting,
  fileToRename,
  renameNewFilename,
  bRenaming,
  renameError,
  fileLabel,
  hasUnsavedChanges,
  fetchFiles,
  selectFile,
  confirmDiscardAndSelect,
  saveCurrent,
  cancelDelete,
  deleteFile,
  startRename,
  cancelRename,
  submitRename,
  resetForWorkspaceChange
} = ruleFiles;

const {
  ruleTemplates,
  bRuleTemplatesLoading,
  ruleTemplatesError,
  bShowTemplateModal,
  newTemplateName,
  newTemplateDescription,
  newTemplateContent,
  bCreatingTemplate,
  createTemplateError,
  bShowNewRuleModal,
  newRuleMode,
  newRuleFilename,
  selectedTemplateId,
  bCreatingRule,
  createRuleError,
  fetchRuleTemplates,
  openTemplateModal,
  closeTemplateModal,
  createTemplate,
  openNewRuleModal,
  closeNewRuleModal,
  createRule
} = useNewRuleDialog({
  files,
  bHasTarget: ruleFiles.bHasTarget,
  blankRuleContent: () => blankRuleContent.value,
  writeFile: ruleFiles.writeFile,
  reloadAndOpen: ruleFiles.reloadAndOpen,
  showSuccess: ruleFiles.showSuccess
});

const deleteDescription = computed(() =>
  fileToDelete.value ? `Delete "${fileToDelete.value}"? This cannot be undone.` : ''
);

// -------------------------------------------------- Watchers --------------------------------------------------

// The workspace RouterView is unkeyed, so this component is reused across workspaces.
watch(workspaceId, () => {
  if (bIsGlobal.value) {
    return;
  }
  resetForWorkspaceChange();
  closeNewRuleModal();
  void fetchFiles();
});

// -------------------------------------------------- Lifecycle --------------------------------------------------

onMounted(async () => {
  await Promise.all([fetchFiles(), fetchRuleTemplates()]);
});

defineExpose({ hasUnsavedChanges });
</script>

<template>
  <div>
  <!-- Header -->
  <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
    <div v-if="!hideHeader">
      <h1 class="text-xl font-semibold text-text-primary flex items-center gap-2">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="select-none"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><line x1="9" y1="12" x2="15" y2="12"/><line x1="9" y1="16" x2="12" y2="16"/></svg>
        {{ pageTitle }}
      </h1>
      <p v-if="bIsGlobal" class="text-sm text-text-muted mt-1">
        {{ pageDescription }}
      </p>
      <p v-else class="text-sm text-text-muted mt-1">
        View and edit workspace rules stored in
        <span class="font-mono text-xs">.cursor/rules</span>
        for this workspace.
      </p>
    </div>
    <div class="flex items-center gap-2" :class="{ 'ml-auto': hideHeader }">
      <button
        type="button"
        class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-on-accent bg-primary rounded-lg hover:bg-primary/90 transition-colors"
        @click="openNewRuleModal"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="select-none"><path d="M12 5v14M5 12h14"/></svg>
        New rule
      </button>
    </div>
  </div>

  <!-- Global messages -->
  <div
    v-if="listError"
    class="mb-4 px-4 py-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm"
  >
    {{ listError }}
  </div>
  <div
    v-if="successMessage"
    class="mb-4 px-4 py-3 rounded-lg bg-success/10 border border-success/20 text-success text-sm"
  >
    {{ successMessage }}
  </div>

  <!-- Loading -->
  <ListPageSkeleton v-if="bListLoading" variant="rows" :count="5" :label="skeletonLabel" />

  <!-- Empty / missing rules dir -->
  <div
    v-else-if="files.length === 0"
    class="rounded-lg border border-fg/10 bg-fg/[0.02] py-10 px-4 text-center text-text-muted text-sm"
  >
    <p v-if="bIsGlobal">No global rule files yet.</p>
    <p v-else-if="bRulesDirMissing">
      No <span class="font-mono text-xs">.cursor/rules</span> directory was found for this
      workspace.
    </p>
    <p v-else>
      No rule files were found in
      <span class="font-mono text-xs">.cursor/rules</span>.
    </p>
    <p class="mt-2 text-xs text-text-muted">
      <template v-if="bIsGlobal">
        Use the <span class="font-semibold">New rule</span> button above to create one. They apply
        to every workspace.
      </template>
      <template v-else>
        Use the <span class="font-semibold">New rule</span> button above to create one, or add
        Markdown files (for example <span class="font-mono">project-guidelines.mdc</span>) in that
        folder.
      </template>
    </p>
  </div>

  <!-- Rules list + editor -->
  <div v-else class="grid grid-cols-1 md:grid-cols-[240px,minmax(0,1fr)] gap-4">
    <!-- Sidebar: file list -->
    <RuleFileList
      :files="files"
      :selected-filename="selectedFilename"
      @select="selectFile"
      @rename="startRename"
      @delete="fileToDelete = $event"
    />

    <!-- Editor -->
    <RuleFileEditorPane
      v-model:content="content"
      :file-label="fileLabel"
      :selected-filename="selectedFilename"
      :b-unsaved-changes="hasUnsavedChanges"
      :b-saving="bSaving"
      :b-content-loading="bContentLoading"
      :save-error="saveError"
      @save="saveCurrent"
    />
  </div>

    <!-- Delete rule file confirmation -->
    <ConfirmModal
      :model-value="fileToDelete !== null"
      title="Delete rule file"
      :description="deleteDescription"
      confirm-label="Delete"
      variant="danger"
      :loading="bDeleting"
      @update:model-value="(v: boolean) => !v && cancelDelete()"
      @confirm="deleteFile"
    />

    <!-- Discard unsaved changes confirmation -->
    <ConfirmModal
      v-model="bShowDiscardConfirm"
      title="Discard changes"
      description="Discard unsaved changes to the current rule file?"
      confirm-label="Discard"
      variant="danger"
      @confirm="confirmDiscardAndSelect"
    />

    <!-- Rename rule file -->
    <RenameRuleFileModal
      v-if="fileToRename"
      v-model:new-filename="renameNewFilename"
      :filename="fileToRename"
      :b-renaming="bRenaming"
      :error="renameError"
      @cancel="cancelRename"
      @submit="submitRename"
    />

    <!-- New rule file modal -->
    <NewRuleModal
      v-if="bShowNewRuleModal"
      v-model:mode="newRuleMode"
      v-model:filename="newRuleFilename"
      v-model:selected-template-id="selectedTemplateId"
      :templates="ruleTemplates"
      :b-templates-loading="bRuleTemplatesLoading"
      :templates-error="ruleTemplatesError"
      :b-creating="bCreatingRule"
      :error="createRuleError"
      @close="closeNewRuleModal"
      @create="createRule"
      @new-template="openTemplateModal"
    />

    <!-- New template modal -->
    <NewRuleTemplateModal
      v-if="bShowTemplateModal"
      v-model:name="newTemplateName"
      v-model:description="newTemplateDescription"
      v-model:content="newTemplateContent"
      :b-creating="bCreatingTemplate"
      :error="createTemplateError"
      @close="closeTemplateModal"
      @create="createTemplate"
    />
  </div>
</template>
