/**
 * Rule files state — list, selection, editor content with dirty tracking,
 * save, delete and rename for either the global rules or one workspace's
 * `.cursor/rules`.
 * Extracted from RuleFilesEditor.vue.
 */

// node_modules
import { computed, ref } from 'vue';

// classes
import { workspaceRulesApi, globalRulesApi } from '@/classes/api';
import { notifyApiError } from '@/lib/notifyApiError';

// types
import type { WorkspaceRuleFileSummary } from '@/@types/index';

// -------------------------------------------------- Types --------------------------------------------------

type RuleFilesClient = {
  list: typeof globalRulesApi.list;
  read: typeof globalRulesApi.read;
  update: typeof globalRulesApi.update;
  remove: typeof globalRulesApi.remove;
  rename: typeof globalRulesApi.rename;
};

type ApiError = {
  response?: { status?: number; data?: { error?: string; code?: string } };
  message?: string;
};

export interface UseRuleFilesContext {
  bIsGlobal: () => boolean;
  /** Empty string when no workspace is set; ignored for global rules. */
  workspaceId: () => string;
}

export function useRuleFiles(ctx: UseRuleFilesContext) {
  // -------------------------------------------------- Refs --------------------------------------------------
  const files = ref<WorkspaceRuleFileSummary[]>([]);
  const bListLoading = ref(true);
  const listError = ref<string | null>(null);
  const bRulesDirMissing = ref(false);
  const selectedFilename = ref<string | null>(null);
  const bContentLoading = ref(false);
  const content = ref('');
  const originalContent = ref('');
  const bSaving = ref(false);
  const saveError = ref<string | null>(null);
  const successMessage = ref<string | null>(null);
  const bShowDiscardConfirm = ref<boolean>(false);
  const pendingSelectFilename = ref<string | null>(null);
  const fileToDelete = ref<string | null>(null);
  const bDeleting = ref(false);
  const deleteError = ref<string | null>(null);
  const fileToRename = ref<string | null>(null);
  const renameNewFilename = ref('');
  const bRenaming = ref(false);
  const renameError = ref<string | null>(null);
  /** Bumped on workspace change; responses from an older workspace are discarded. */
  let workspaceGen = 0;
  /** Bumped per loadFile; older read responses are discarded. */
  let loadSeq = 0;

  // -------------------------------------------------- Computed --------------------------------------------------
  const fileLabel = computed(() => {
    const file = files.value.find((f) => f.filename === selectedFilename.value);
    return file?.label ?? selectedFilename.value ?? '';
  });
  const hasUnsavedChanges = computed(
    () => selectedFilename.value !== null && content.value !== originalContent.value
  );

  // -------------------------------------------------- Methods --------------------------------------------------

  /** False for workspace rules while no workspace id is known yet. */
  function bHasTarget(): boolean {
    return ctx.bIsGlobal() || !!ctx.workspaceId();
  }

  function showSuccess(msg: string): void {
    successMessage.value = msg;
    setTimeout(() => {
      if (successMessage.value === msg) {
        successMessage.value = null;
      }
    }, 3000);
  }

  function rulesApi(): RuleFilesClient {
    if (ctx.bIsGlobal()) {
      return globalRulesApi;
    }
    const id = ctx.workspaceId();
    return {
      list: () => workspaceRulesApi.list(id),
      read: (filename: string) => workspaceRulesApi.read(id, filename),
      update: (filename: string, content: string) =>
        workspaceRulesApi.update(id, filename, content),
      remove: (filename: string) => workspaceRulesApi.remove(id, filename),
      rename: (filename: string, newFilename: string) =>
        workspaceRulesApi.rename(id, filename, newFilename)
    };
  }

  async function fetchFiles(): Promise<void> {
    if (!bHasTarget()) {
      return;
    }
    const gen = workspaceGen;
    bListLoading.value = true;
    listError.value = null;
    bRulesDirMissing.value = false;
    try {
      const { data } = await rulesApi().list();
      if (gen !== workspaceGen) {
        return;
      }
      files.value = data ?? [];
      if (files.value.length > 0) {
        // Initial selection without unsaved-change prompt.
        selectedFilename.value = files.value[0].filename;
        await loadFile(files.value[0].filename);
      } else {
        selectedFilename.value = null;
        content.value = '';
        originalContent.value = '';
      }
    } catch (e: unknown) {
      if (gen !== workspaceGen) {
        return;
      }
      const caughtError = e as ApiError;
      const code = caughtError.response?.data?.code;
      if (code === 'RULES_DIR_NOT_FOUND') {
        bRulesDirMissing.value = true;
        files.value = [];
        selectedFilename.value = null;
        content.value = '';
        originalContent.value = '';
        listError.value = null;
      } else if (code === 'WORKSPACE_NOT_FOUND' || caughtError.response?.status === 404) {
        listError.value = 'Workspace not found.';
      } else {
        listError.value = caughtError.response?.data?.error ?? 'Failed to load rules';
      }
    } finally {
      if (gen === workspaceGen) {
        bListLoading.value = false;
      }
    }
  }

  async function loadFile(filename: string): Promise<void> {
    if (!bHasTarget()) {
      return;
    }
    const seq = ++loadSeq;
    const gen = workspaceGen;
    // Drop responses for a file/workspace that is no longer selected.
    const bIsCurrent = (): boolean =>
      seq === loadSeq && gen === workspaceGen && selectedFilename.value === filename;
    bContentLoading.value = true;
    saveError.value = null;
    try {
      const { data } = await rulesApi().read(filename);
      if (!bIsCurrent()) {
        return;
      }
      content.value = data.content ?? '';
      originalContent.value = content.value;
    } catch (e: unknown) {
      if (!bIsCurrent()) {
        return;
      }
      const caughtError = e as ApiError;
      const code = caughtError.response?.data?.code;
      if (code === 'FILE_NOT_FOUND') {
        saveError.value = 'Rule file not found. It may have been deleted.';
      } else if (code === 'RULES_DIR_NOT_FOUND') {
        bRulesDirMissing.value = true;
        saveError.value = 'Rules directory not found for this workspace.';
      } else {
        saveError.value = caughtError.response?.data?.error ?? 'Failed to load rule file';
      }
      content.value = '';
      originalContent.value = '';
    } finally {
      if (seq === loadSeq) {
        bContentLoading.value = false;
      }
    }
  }

  /** Selects a file and loads it, without the unsaved-change prompt. */
  async function openFile(filename: string): Promise<void> {
    selectedFilename.value = filename;
    await loadFile(filename);
  }

  async function selectFile(filename: string): Promise<void> {
    if (filename === selectedFilename.value) {
      return;
    }
    if (hasUnsavedChanges.value) {
      pendingSelectFilename.value = filename;
      bShowDiscardConfirm.value = true;
      return;
    }
    await openFile(filename);
  }

  async function confirmDiscardAndSelect(): Promise<void> {
    const filename = pendingSelectFilename.value;
    bShowDiscardConfirm.value = false;
    pendingSelectFilename.value = null;
    if (!filename) {
      return;
    }
    await openFile(filename);
  }

  async function saveCurrent(): Promise<void> {
    if (!bHasTarget() || !selectedFilename.value || !hasUnsavedChanges.value) {
      return;
    }
    const gen = workspaceGen;
    const savedContent = content.value;
    bSaving.value = true;
    saveError.value = null;
    try {
      await rulesApi().update(selectedFilename.value, savedContent);
      if (gen !== workspaceGen) {
        return;
      }
      originalContent.value = savedContent;
      showSuccess('Rule saved');
    } catch (e: unknown) {
      if (gen !== workspaceGen) {
        return;
      }
      const caughtError = e as ApiError;
      saveError.value =
        caughtError.response?.data?.error ?? caughtError.message ?? 'Failed to save rule file';
    } finally {
      bSaving.value = false;
    }
  }

  /** Writes a rule file (creating it when missing). Rejects with the API error. */
  async function writeFile(filename: string, fileContent: string): Promise<void> {
    await rulesApi().update(filename, fileContent);
  }

  /** Reloads the list, then opens `filename`. */
  async function reloadAndOpen(filename: string): Promise<void> {
    await fetchFiles();
    await openFile(filename);
  }

  function cancelDelete(): void {
    fileToDelete.value = null;
    deleteError.value = null;
  }

  async function deleteFile(): Promise<void> {
    if (!bHasTarget() || !fileToDelete.value) {
      return;
    }
    bDeleting.value = true;
    deleteError.value = null;
    try {
      await rulesApi().remove(fileToDelete.value);
      const wasSelected = selectedFilename.value === fileToDelete.value;
      fileToDelete.value = null;
      await fetchFiles();
      if (wasSelected && files.value.length > 0) {
        await openFile(files.value[0].filename);
      }
      showSuccess('Rule file deleted');
    } catch (e: unknown) {
      const caughtError = e as ApiError;
      deleteError.value =
        caughtError.response?.data?.error ?? caughtError.message ?? 'Failed to delete rule file';
      notifyApiError(e, 'Failed to delete rule file');
    } finally {
      bDeleting.value = false;
    }
  }

  function startRename(filename: string): void {
    fileToRename.value = filename;
    renameNewFilename.value = filename;
    renameError.value = null;
  }

  function cancelRename(): void {
    fileToRename.value = null;
    renameNewFilename.value = '';
    renameError.value = null;
  }

  async function submitRename(): Promise<void> {
    if (!bHasTarget() || !fileToRename.value) {
      return;
    }
    const newName = renameNewFilename.value.trim();
    if (!newName || newName === fileToRename.value) {
      cancelRename();
      return;
    }
    if (files.value.some((f) => f.filename !== fileToRename.value && f.filename === newName)) {
      renameError.value = 'A file with that name already exists';
      return;
    }
    bRenaming.value = true;
    renameError.value = null;
    try {
      await rulesApi().rename(fileToRename.value, newName);
      const wasSelected = selectedFilename.value === fileToRename.value;
      cancelRename();
      await fetchFiles();
      if (wasSelected) {
        await openFile(newName);
      }
      showSuccess('Rule file renamed');
    } catch (e: unknown) {
      const caughtError = e as ApiError;
      renameError.value =
        caughtError.response?.data?.error ?? caughtError.message ?? 'Failed to rename rule file';
    } finally {
      bRenaming.value = false;
    }
  }

  /** Clears everything tied to the previous workspace and invalidates its in-flight requests. */
  function resetForWorkspaceChange(): void {
    workspaceGen++;
    loadSeq++;
    files.value = [];
    listError.value = null;
    bRulesDirMissing.value = false;
    selectedFilename.value = null;
    content.value = '';
    originalContent.value = '';
    bContentLoading.value = false;
    saveError.value = null;
    bShowDiscardConfirm.value = false;
    pendingSelectFilename.value = null;
    fileToDelete.value = null;
    deleteError.value = null;
    cancelRename();
  }

  return {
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
    bHasTarget,
    showSuccess,
    fetchFiles,
    selectFile,
    confirmDiscardAndSelect,
    saveCurrent,
    writeFile,
    reloadAndOpen,
    cancelDelete,
    deleteFile,
    startRename,
    cancelRename,
    submitRename,
    resetForWorkspaceChange
  };
}
