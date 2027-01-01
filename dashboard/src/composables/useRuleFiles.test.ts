// node_modules
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const { workspaceApi, globalApi, notifyApiErrorMock } = vi.hoisted(() => ({
  workspaceApi: {
    list: vi.fn(),
    read: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    rename: vi.fn()
  },
  globalApi: {
    list: vi.fn(),
    read: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    rename: vi.fn()
  },
  notifyApiErrorMock: vi.fn()
}));

vi.mock('@/classes/api', () => ({ workspaceRulesApi: workspaceApi, globalRulesApi: globalApi }));
vi.mock('@/lib/notifyApiError', () => ({ notifyApiError: notifyApiErrorMock }));

// composables
import { useRuleFiles } from './useRuleFiles';

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function apiError(data: { error?: string; code?: string }, status = 400): unknown {
  return { response: { status, data } };
}

/** Workspace-backed composable whose workspace id can be switched through `target.id`. */
function setupWorkspace(id = 'ws-a') {
  const target = { id };
  const ruleFiles = useRuleFiles({ bIsGlobal: () => false, workspaceId: () => target.id });
  return { target, ruleFiles };
}

describe('useRuleFiles', () => {
  beforeEach(() => {
    for (const api of [workspaceApi, globalApi]) {
      for (const mock of Object.values(api)) {
        mock.mockReset();
      }
    }
    notifyApiErrorMock.mockReset();
    workspaceApi.list.mockResolvedValue({
      data: [{ filename: 'a.md', label: 'Alpha' }, { filename: 'b.md' }]
    });
    workspaceApi.read.mockImplementation((_id: string, filename: string) =>
      Promise.resolve({ data: { content: `${filename} content` } })
    );
    workspaceApi.update.mockResolvedValue({});
    workspaceApi.remove.mockResolvedValue({});
    workspaceApi.rename.mockResolvedValue({});
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('fetchFiles', () => {
    it('loads the list and opens the first file', async () => {
      const { ruleFiles } = setupWorkspace();
      expect(ruleFiles.bListLoading.value).toBe(true);

      await ruleFiles.fetchFiles();

      expect(workspaceApi.list).toHaveBeenCalledWith('ws-a');
      expect(workspaceApi.read).toHaveBeenCalledWith('ws-a', 'a.md');
      expect(ruleFiles.files.value).toHaveLength(2);
      expect(ruleFiles.selectedFilename.value).toBe('a.md');
      expect(ruleFiles.fileLabel.value).toBe('Alpha');
      expect(ruleFiles.content.value).toBe('a.md content');
      expect(ruleFiles.hasUnsavedChanges.value).toBe(false);
      expect(ruleFiles.bListLoading.value).toBe(false);
    });

    it('does nothing for workspace rules without a workspace id', async () => {
      const { ruleFiles } = setupWorkspace('');

      await ruleFiles.fetchFiles();

      expect(ruleFiles.bHasTarget()).toBe(false);
      expect(workspaceApi.list).not.toHaveBeenCalled();
      expect(ruleFiles.bListLoading.value).toBe(true);
    });

    it('uses the global rules api for global rules', async () => {
      globalApi.list.mockResolvedValue({ data: [{ filename: 'general.mdc' }] });
      globalApi.read.mockResolvedValue({ data: { content: 'global' } });
      const ruleFiles = useRuleFiles({ bIsGlobal: () => true, workspaceId: () => '' });

      await ruleFiles.fetchFiles();

      expect(globalApi.read).toHaveBeenCalledWith('general.mdc');
      expect(workspaceApi.list).not.toHaveBeenCalled();
      expect(ruleFiles.content.value).toBe('global');
      expect(ruleFiles.fileLabel.value).toBe('general.mdc');
    });

    it('flags a missing rules directory without a list error', async () => {
      workspaceApi.list.mockRejectedValue(apiError({ code: 'RULES_DIR_NOT_FOUND' }, 404));
      const { ruleFiles } = setupWorkspace();

      await ruleFiles.fetchFiles();

      expect(ruleFiles.bRulesDirMissing.value).toBe(true);
      expect(ruleFiles.listError.value).toBeNull();
      expect(ruleFiles.files.value).toEqual([]);
      expect(ruleFiles.bListLoading.value).toBe(false);
    });

    it('maps list failures to an error message', async () => {
      const { ruleFiles } = setupWorkspace();

      workspaceApi.list.mockRejectedValue(apiError({}, 404));
      await ruleFiles.fetchFiles();
      expect(ruleFiles.listError.value).toBe('Workspace not found.');

      workspaceApi.list.mockRejectedValue(apiError({ error: 'Boom' }, 500));
      await ruleFiles.fetchFiles();
      expect(ruleFiles.listError.value).toBe('Boom');

      workspaceApi.list.mockRejectedValue(new Error('network'));
      await ruleFiles.fetchFiles();
      expect(ruleFiles.listError.value).toBe('Failed to load rules');
    });
  });

  describe('loading a file', () => {
    it('reports a read failure and clears the editor', async () => {
      workspaceApi.read.mockRejectedValue(apiError({ code: 'FILE_NOT_FOUND' }, 404));
      const { ruleFiles } = setupWorkspace();

      await ruleFiles.fetchFiles();

      expect(ruleFiles.saveError.value).toBe('Rule file not found. It may have been deleted.');
      expect(ruleFiles.content.value).toBe('');
      expect(ruleFiles.bContentLoading.value).toBe(false);
    });

    it('keeps only the latest selection when reads resolve out of order', async () => {
      const { ruleFiles } = setupWorkspace();
      await ruleFiles.fetchFiles();
      const slowRead = deferred<{ data: { content: string } }>();
      workspaceApi.read.mockImplementation((_id: string, filename: string) =>
        filename === 'b.md' ? slowRead.promise : Promise.resolve({ data: { content: 'a again' } })
      );

      const selectB = ruleFiles.selectFile('b.md');
      await ruleFiles.selectFile('a.md');
      slowRead.resolve({ data: { content: 'stale b' } });
      await selectB;

      expect(ruleFiles.selectedFilename.value).toBe('a.md');
      expect(ruleFiles.content.value).toBe('a again');
      expect(ruleFiles.bContentLoading.value).toBe(false);
    });

    it('drops a late response from the previous workspace', async () => {
      const lateList = deferred<{ data: Array<{ filename: string }> }>();
      workspaceApi.list.mockImplementation((id: string) =>
        id === 'ws-a' ? lateList.promise : Promise.resolve({ data: [{ filename: 'b.md' }] })
      );
      const { target, ruleFiles } = setupWorkspace();
      const staleFetch = ruleFiles.fetchFiles();

      target.id = 'ws-b';
      ruleFiles.resetForWorkspaceChange();
      await ruleFiles.fetchFiles();
      lateList.resolve({ data: [{ filename: 'a.md' }] });
      await staleFetch;

      expect(ruleFiles.files.value).toEqual([{ filename: 'b.md' }]);
      expect(ruleFiles.selectedFilename.value).toBe('b.md');
      expect(ruleFiles.bListLoading.value).toBe(false);
    });
  });

  describe('selection with unsaved changes', () => {
    it('asks before discarding and switches only after confirmation', async () => {
      const { ruleFiles } = setupWorkspace();
      await ruleFiles.fetchFiles();
      ruleFiles.content.value = 'edited';
      expect(ruleFiles.hasUnsavedChanges.value).toBe(true);

      await ruleFiles.selectFile('b.md');
      expect(ruleFiles.bShowDiscardConfirm.value).toBe(true);
      expect(ruleFiles.selectedFilename.value).toBe('a.md');
      expect(ruleFiles.content.value).toBe('edited');

      await ruleFiles.confirmDiscardAndSelect();
      expect(ruleFiles.bShowDiscardConfirm.value).toBe(false);
      expect(ruleFiles.selectedFilename.value).toBe('b.md');
      expect(ruleFiles.content.value).toBe('b.md content');
      expect(ruleFiles.hasUnsavedChanges.value).toBe(false);
    });

    it('ignores re-selecting the current file', async () => {
      const { ruleFiles } = setupWorkspace();
      await ruleFiles.fetchFiles();
      ruleFiles.content.value = 'edited';

      await ruleFiles.selectFile('a.md');

      expect(ruleFiles.bShowDiscardConfirm.value).toBe(false);
      expect(workspaceApi.read).toHaveBeenCalledTimes(1);
    });
  });

  describe('saveCurrent', () => {
    it('saves edits, clears the dirty flag and flashes a success message', async () => {
      vi.useFakeTimers();
      const { ruleFiles } = setupWorkspace();
      await ruleFiles.fetchFiles();

      await ruleFiles.saveCurrent();
      expect(workspaceApi.update).not.toHaveBeenCalled();

      ruleFiles.content.value = 'edited';
      await ruleFiles.saveCurrent();

      expect(workspaceApi.update).toHaveBeenCalledWith('ws-a', 'a.md', 'edited');
      expect(ruleFiles.hasUnsavedChanges.value).toBe(false);
      expect(ruleFiles.successMessage.value).toBe('Rule saved');
      vi.advanceTimersByTime(3000);
      expect(ruleFiles.successMessage.value).toBeNull();
    });

    it('keeps the edits dirty and shows the error when saving fails', async () => {
      workspaceApi.update.mockRejectedValue(apiError({ error: 'Disk full' }, 500));
      const { ruleFiles } = setupWorkspace();
      await ruleFiles.fetchFiles();
      ruleFiles.content.value = 'edited';

      await ruleFiles.saveCurrent();

      expect(ruleFiles.saveError.value).toBe('Disk full');
      expect(ruleFiles.hasUnsavedChanges.value).toBe(true);
      expect(ruleFiles.bSaving.value).toBe(false);
    });
  });

  describe('deleteFile', () => {
    it('removes the file, reloads the list and opens the first remaining file', async () => {
      const { ruleFiles } = setupWorkspace();
      await ruleFiles.fetchFiles();
      workspaceApi.list.mockResolvedValue({ data: [{ filename: 'b.md' }] });
      ruleFiles.fileToDelete.value = 'a.md';

      await ruleFiles.deleteFile();

      expect(workspaceApi.remove).toHaveBeenCalledWith('ws-a', 'a.md');
      expect(ruleFiles.fileToDelete.value).toBeNull();
      expect(ruleFiles.selectedFilename.value).toBe('b.md');
      expect(ruleFiles.content.value).toBe('b.md content');
      expect(ruleFiles.successMessage.value).toBe('Rule file deleted');
    });

    it('keeps the confirmation open and toasts when the delete fails', async () => {
      const error = apiError({ error: 'Nope' }, 409);
      workspaceApi.remove.mockRejectedValue(error);
      const { ruleFiles } = setupWorkspace();
      await ruleFiles.fetchFiles();
      ruleFiles.fileToDelete.value = 'a.md';

      await ruleFiles.deleteFile();

      expect(ruleFiles.fileToDelete.value).toBe('a.md');
      expect(ruleFiles.bDeleting.value).toBe(false);
      expect(notifyApiErrorMock).toHaveBeenCalledWith(error, 'Failed to delete rule file');

      ruleFiles.cancelDelete();
      expect(ruleFiles.fileToDelete.value).toBeNull();
    });
  });

  describe('rename', () => {
    it('renames the selected file and reopens it under the new name', async () => {
      const { ruleFiles } = setupWorkspace();
      await ruleFiles.fetchFiles();
      workspaceApi.list.mockResolvedValue({ data: [{ filename: 'b.md' }, { filename: 'c.md' }] });

      ruleFiles.startRename('a.md');
      expect(ruleFiles.renameNewFilename.value).toBe('a.md');
      ruleFiles.renameNewFilename.value = ' c.md ';
      await ruleFiles.submitRename();

      expect(workspaceApi.rename).toHaveBeenCalledWith('ws-a', 'a.md', 'c.md');
      expect(ruleFiles.fileToRename.value).toBeNull();
      expect(ruleFiles.selectedFilename.value).toBe('c.md');
      expect(ruleFiles.content.value).toBe('c.md content');
      expect(ruleFiles.successMessage.value).toBe('Rule file renamed');
    });

    it('rejects a name that another file already uses', async () => {
      const { ruleFiles } = setupWorkspace();
      await ruleFiles.fetchFiles();

      ruleFiles.startRename('a.md');
      ruleFiles.renameNewFilename.value = 'b.md';
      await ruleFiles.submitRename();

      expect(workspaceApi.rename).not.toHaveBeenCalled();
      expect(ruleFiles.renameError.value).toBe('A file with that name already exists');
      expect(ruleFiles.fileToRename.value).toBe('a.md');
    });

    it('closes without a request when the name is unchanged', async () => {
      const { ruleFiles } = setupWorkspace();
      await ruleFiles.fetchFiles();

      ruleFiles.startRename('a.md');
      await ruleFiles.submitRename();

      expect(workspaceApi.rename).not.toHaveBeenCalled();
      expect(ruleFiles.fileToRename.value).toBeNull();
    });
  });

  describe('reloadAndOpen', () => {
    it('opens the given file after writing it', async () => {
      const { ruleFiles } = setupWorkspace();
      await ruleFiles.fetchFiles();

      await ruleFiles.writeFile('b.md', 'new');
      await ruleFiles.reloadAndOpen('b.md');

      expect(workspaceApi.update).toHaveBeenCalledWith('ws-a', 'b.md', 'new');
      expect(workspaceApi.list).toHaveBeenCalledTimes(2);
      expect(ruleFiles.selectedFilename.value).toBe('b.md');
      expect(ruleFiles.content.value).toBe('b.md content');
    });
  });

  it('resetForWorkspaceChange clears state tied to the previous workspace', async () => {
    const { ruleFiles } = setupWorkspace();
    await ruleFiles.fetchFiles();
    ruleFiles.content.value = 'edited';
    await ruleFiles.selectFile('b.md');
    ruleFiles.fileToDelete.value = 'a.md';
    ruleFiles.startRename('a.md');

    ruleFiles.resetForWorkspaceChange();

    expect(ruleFiles.files.value).toEqual([]);
    expect(ruleFiles.selectedFilename.value).toBeNull();
    expect(ruleFiles.content.value).toBe('');
    expect(ruleFiles.hasUnsavedChanges.value).toBe(false);
    expect(ruleFiles.bShowDiscardConfirm.value).toBe(false);
    expect(ruleFiles.fileToDelete.value).toBeNull();
    expect(ruleFiles.fileToRename.value).toBeNull();
  });
});
