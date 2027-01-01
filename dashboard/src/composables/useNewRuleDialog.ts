/**
 * "New rule" flow — the new rule file dialog (blank or from a template), the
 * templates it offers, and the nested "new template" dialog.
 * Extracted from RuleFilesEditor.vue.
 */

// node_modules
import { ref, type Ref } from 'vue';

// classes
import { roleTemplatesApi } from '@/classes/api';

// types
import type { WorkspaceRuleFileSummary, RoleTemplate } from '@/@types/index';

// -------------------------------------------------- Types --------------------------------------------------

type ApiError = { response?: { data?: { error?: string } }; message?: string };

export type NewRuleMode = 'blank' | 'template';

export interface UseNewRuleDialogContext {
  files: Ref<WorkspaceRuleFileSummary[]>;
  /** False while there is nowhere to write to (workspace rules without a workspace id). */
  bHasTarget: () => boolean;
  /** Content of a rule created in "blank" mode. */
  blankRuleContent: () => string;
  writeFile: (filename: string, content: string) => Promise<void>;
  reloadAndOpen: (filename: string) => Promise<void>;
  showSuccess: (msg: string) => void;
}

export function useNewRuleDialog(ctx: UseNewRuleDialogContext) {
  // -------------------------------------------------- Refs --------------------------------------------------
  const ruleTemplates = ref<RoleTemplate[]>([]);
  const bRuleTemplatesLoading = ref(false);
  const ruleTemplatesError = ref<string | null>(null);
  const bShowTemplateModal = ref(false);
  const newTemplateName = ref('');
  const newTemplateDescription = ref('');
  const newTemplateContent = ref('');
  const bCreatingTemplate = ref(false);
  const createTemplateError = ref<string | null>(null);
  const bShowNewRuleModal = ref(false);
  const newRuleMode = ref<NewRuleMode>('blank');
  const newRuleFilename = ref('');
  const selectedTemplateId = ref<string | null>(null);
  const bCreatingRule = ref(false);
  const createRuleError = ref<string | null>(null);

  // -------------------------------------------------- Methods --------------------------------------------------

  async function fetchRuleTemplates(): Promise<void> {
    bRuleTemplatesLoading.value = true;
    ruleTemplatesError.value = null;
    try {
      const { data } = await roleTemplatesApi.list();
      ruleTemplates.value = data ?? [];
    } catch (e) {
      console.error('Failed to fetch templates for rules:', e);
      ruleTemplates.value = [];
      ruleTemplatesError.value = 'Failed to load templates from settings';
    } finally {
      bRuleTemplatesLoading.value = false;
    }
  }

  function openTemplateModal(): void {
    bShowTemplateModal.value = true;
    createTemplateError.value = null;
    newTemplateName.value = '';
    newTemplateDescription.value = '';
    newTemplateContent.value = '';
  }

  function closeTemplateModal(): void {
    if (bCreatingTemplate.value) {
      return;
    }
    bShowTemplateModal.value = false;
    createTemplateError.value = null;
  }

  async function createTemplate(): Promise<void> {
    const name = newTemplateName.value.trim();
    createTemplateError.value = null;

    if (!name) {
      createTemplateError.value = 'Template name is required';
      return;
    }
    if (!newTemplateContent.value.trim()) {
      createTemplateError.value = 'Template content is required';
      return;
    }
    if (ruleTemplates.value.some((t) => t.name.toLowerCase() === name.toLowerCase())) {
      createTemplateError.value = 'A template with this name already exists';
      return;
    }

    bCreatingTemplate.value = true;
    try {
      const { data } = await roleTemplatesApi.create({
        name,
        description: newTemplateDescription.value.trim() || null,
        content: newTemplateContent.value
      });
      await fetchRuleTemplates();
      selectedTemplateId.value = data?.id ?? selectedTemplateId.value;
      newRuleMode.value = 'template';
      // not closeTemplateModal(): it ignores close requests while the create is still in flight
      bShowTemplateModal.value = false;
      ctx.showSuccess('Template created');
    } catch (e: unknown) {
      const caughtError = e as ApiError;
      createTemplateError.value =
        caughtError.response?.data?.error ?? caughtError.message ?? 'Failed to create template';
    } finally {
      bCreatingTemplate.value = false;
    }
  }

  function openNewRuleModal(): void {
    bShowNewRuleModal.value = true;
    newRuleMode.value = 'blank';
    newRuleFilename.value = '';
    selectedTemplateId.value = null;
    createRuleError.value = null;
  }

  function closeNewRuleModal(): void {
    bShowNewRuleModal.value = false;
    createRuleError.value = null;
  }

  async function createRule(): Promise<void> {
    if (!ctx.bHasTarget()) {
      return;
    }
    const filename = newRuleFilename.value.trim();
    createRuleError.value = null;

    if (!filename) {
      createRuleError.value = 'Filename is required';
      return;
    }
    if (
      filename === '.' ||
      filename === '..' ||
      filename.includes('/') ||
      filename.includes('\\')
    ) {
      createRuleError.value = 'Filename must not contain path separators';
      return;
    }
    if (ctx.files.value.some((f) => f.filename === filename)) {
      createRuleError.value = 'A file with that name already exists';
      return;
    }

    let initialContent = '';
    if (newRuleMode.value === 'template') {
      const tpl = ruleTemplates.value.find((t) => t.id === selectedTemplateId.value);
      if (!tpl) {
        createRuleError.value = 'Select a template';
        return;
      }
      initialContent = tpl.content;
    } else {
      initialContent = ctx.blankRuleContent();
    }

    bCreatingRule.value = true;
    try {
      await ctx.writeFile(filename, initialContent);
      closeNewRuleModal();
      await ctx.reloadAndOpen(filename);
      ctx.showSuccess('Rule file created');
    } catch (e: unknown) {
      const caughtError = e as ApiError;
      createRuleError.value =
        caughtError.response?.data?.error ?? caughtError.message ?? 'Failed to create rule file';
    } finally {
      bCreatingRule.value = false;
    }
  }

  return {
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
  };
}
