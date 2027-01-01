// node_modules
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ref } from 'vue';

const { listMock, createMock } = vi.hoisted(() => ({ listMock: vi.fn(), createMock: vi.fn() }));

vi.mock('@/classes/api', () => ({ roleTemplatesApi: { list: listMock, create: createMock } }));

// composables
import { useNewRuleDialog } from './useNewRuleDialog';

// types
import type { WorkspaceRuleFileSummary } from '@/@types/index';

const TEMPLATE = { id: 'tpl-1', name: 'Guardrails', description: null, content: 'template body' };

function setup(bHasTarget = true) {
  const calls: string[] = [];
  const files = ref([{ filename: 'existing.mdc' }] as WorkspaceRuleFileSummary[]);
  const writeFile = vi.fn((filename: string) => {
    calls.push(`write:${filename}`);
    return Promise.resolve();
  });
  const reloadAndOpen = vi.fn((filename: string) => {
    calls.push(`open:${filename}`);
    return Promise.resolve();
  });
  const showSuccess = vi.fn();
  const dialog = useNewRuleDialog({
    files,
    bHasTarget: () => bHasTarget,
    blankRuleContent: () => 'blank body',
    writeFile,
    reloadAndOpen,
    showSuccess
  });
  return { dialog, calls, writeFile, reloadAndOpen, showSuccess };
}

describe('useNewRuleDialog', () => {
  beforeEach(() => {
    listMock.mockReset();
    createMock.mockReset();
    listMock.mockResolvedValue({ data: [TEMPLATE] });
  });

  describe('templates', () => {
    it('loads templates', async () => {
      const { dialog } = setup();

      await dialog.fetchRuleTemplates();

      expect(dialog.ruleTemplates.value).toEqual([TEMPLATE]);
      expect(dialog.bRuleTemplatesLoading.value).toBe(false);
      expect(dialog.ruleTemplatesError.value).toBeNull();
    });

    it('reports a load failure', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      listMock.mockRejectedValue(new Error('offline'));
      const { dialog } = setup();

      await dialog.fetchRuleTemplates();

      expect(dialog.ruleTemplates.value).toEqual([]);
      expect(dialog.ruleTemplatesError.value).toBe('Failed to load templates from settings');
      consoleError.mockRestore();
    });
  });

  describe('createRule', () => {
    it('resets the form when the dialog opens', () => {
      const { dialog } = setup();
      dialog.newRuleMode.value = 'template';
      dialog.newRuleFilename.value = 'old.mdc';
      dialog.selectedTemplateId.value = 'tpl-1';
      dialog.createRuleError.value = 'old error';

      dialog.openNewRuleModal();

      expect(dialog.bShowNewRuleModal.value).toBe(true);
      expect(dialog.newRuleMode.value).toBe('blank');
      expect(dialog.newRuleFilename.value).toBe('');
      expect(dialog.selectedTemplateId.value).toBeNull();
      expect(dialog.createRuleError.value).toBeNull();
    });

    it('writes a blank rule, closes the dialog and opens the new file', async () => {
      const { dialog, calls, writeFile, showSuccess } = setup();
      dialog.openNewRuleModal();
      dialog.newRuleFilename.value = '  new.mdc ';

      await dialog.createRule();

      expect(writeFile).toHaveBeenCalledWith('new.mdc', 'blank body');
      expect(calls).toEqual(['write:new.mdc', 'open:new.mdc']);
      expect(dialog.bShowNewRuleModal.value).toBe(false);
      expect(dialog.bCreatingRule.value).toBe(false);
      expect(showSuccess).toHaveBeenCalledWith('Rule file created');
    });

    it('uses the selected template content in template mode', async () => {
      const { dialog, writeFile } = setup();
      await dialog.fetchRuleTemplates();
      dialog.openNewRuleModal();
      dialog.newRuleFilename.value = 'new.mdc';
      dialog.newRuleMode.value = 'template';

      await dialog.createRule();
      expect(dialog.createRuleError.value).toBe('Select a template');
      expect(writeFile).not.toHaveBeenCalled();

      dialog.selectedTemplateId.value = 'tpl-1';
      await dialog.createRule();
      expect(writeFile).toHaveBeenCalledWith('new.mdc', 'template body');
    });

    it.each([
      ['   ', 'Filename is required'],
      ['..', 'Filename must not contain path separators'],
      ['dir/new.mdc', 'Filename must not contain path separators'],
      ['dir\\new.mdc', 'Filename must not contain path separators'],
      ['existing.mdc', 'A file with that name already exists']
    ])('rejects filename %j', async (filename, message) => {
      const { dialog, writeFile } = setup();
      dialog.openNewRuleModal();
      dialog.newRuleFilename.value = filename;

      await dialog.createRule();

      expect(dialog.createRuleError.value).toBe(message);
      expect(writeFile).not.toHaveBeenCalled();
      expect(dialog.bShowNewRuleModal.value).toBe(true);
    });

    it('keeps the dialog open with the server error when the write fails', async () => {
      const { dialog, writeFile, reloadAndOpen } = setup();
      writeFile.mockRejectedValue({ response: { data: { error: 'Invalid filename' } } });
      dialog.openNewRuleModal();
      dialog.newRuleFilename.value = 'new.mdc';

      await dialog.createRule();

      expect(dialog.createRuleError.value).toBe('Invalid filename');
      expect(dialog.bShowNewRuleModal.value).toBe(true);
      expect(dialog.bCreatingRule.value).toBe(false);
      expect(reloadAndOpen).not.toHaveBeenCalled();
    });

    it('does nothing without a target to write to', async () => {
      const { dialog, writeFile } = setup(false);
      dialog.openNewRuleModal();
      dialog.newRuleFilename.value = 'new.mdc';

      await dialog.createRule();

      expect(writeFile).not.toHaveBeenCalled();
      expect(dialog.createRuleError.value).toBeNull();
    });
  });

  describe('createTemplate', () => {
    it('validates name, content and duplicates before calling the api', async () => {
      const { dialog } = setup();
      await dialog.fetchRuleTemplates();
      dialog.openTemplateModal();

      await dialog.createTemplate();
      expect(dialog.createTemplateError.value).toBe('Template name is required');

      dialog.newTemplateName.value = 'guardrails';
      await dialog.createTemplate();
      expect(dialog.createTemplateError.value).toBe('Template content is required');

      dialog.newTemplateContent.value = 'body';
      await dialog.createTemplate();
      expect(dialog.createTemplateError.value).toBe('A template with this name already exists');
      expect(createMock).not.toHaveBeenCalled();
    });

    it('creates the template and preselects it for the new rule', async () => {
      createMock.mockResolvedValue({ data: { id: 'tpl-2' } });
      const { dialog, showSuccess } = setup();
      dialog.openNewRuleModal();
      dialog.openTemplateModal();
      dialog.newTemplateName.value = ' Fresh ';
      dialog.newTemplateDescription.value = '  ';
      dialog.newTemplateContent.value = 'body';

      await dialog.createTemplate();

      expect(createMock).toHaveBeenCalledWith({
        name: 'Fresh',
        description: null,
        content: 'body'
      });
      expect(listMock).toHaveBeenCalledTimes(1);
      expect(dialog.selectedTemplateId.value).toBe('tpl-2');
      expect(dialog.newRuleMode.value).toBe('template');
      expect(dialog.bCreatingTemplate.value).toBe(false);
      expect(dialog.bShowTemplateModal.value).toBe(false);
      expect(showSuccess).toHaveBeenCalledWith('Template created');
    });

    it('keeps the template dialog open with the error when creation fails', async () => {
      createMock.mockRejectedValue(new Error('Server exploded'));
      const { dialog } = setup();
      dialog.openTemplateModal();
      dialog.newTemplateName.value = 'Fresh';
      dialog.newTemplateContent.value = 'body';

      await dialog.createTemplate();

      expect(dialog.createTemplateError.value).toBe('Server exploded');
      expect(dialog.bShowTemplateModal.value).toBe(true);
    });
  });
});
