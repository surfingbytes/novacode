// @vitest-environment jsdom
// node_modules
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';

// composables
import { usePromptHistory } from './usePromptHistory';

function setup(history: string[], draft = '') {
  const textarea = document.createElement('textarea');
  document.body.appendChild(textarea);
  const promptText = ref(draft);
  const onTextApplied = vi.fn();
  const api = usePromptHistory({
    promptText,
    textareaEl: ref(textarea),
    history: () => history,
    onTextApplied
  });

  /** Mirrors the v-model binding: the textarea shows the prompt text. */
  function syncTextarea(): void {
    textarea.value = promptText.value;
  }
  syncTextarea();

  async function press(key: 'ArrowUp' | 'ArrowDown', init: KeyboardEventInit = {}) {
    const e = new KeyboardEvent('keydown', { key, cancelable: true, ...init });
    if (key === 'ArrowUp') api.onArrowUpKeydown(e);
    else api.onArrowDownKeydown(e);
    syncTextarea();
    await nextTick();
    return e;
  }

  return { api, textarea, promptText, onTextApplied, press, syncTextarea };
}

describe('usePromptHistory', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('walks back to the oldest prompt and forward to the saved draft', async () => {
    const { promptText, textarea, press } = setup(['first', 'second'], 'my draft');
    textarea.setSelectionRange(0, 0);

    expect((await press('ArrowUp')).defaultPrevented).toBe(true);
    expect(promptText.value).toBe('second');
    await press('ArrowUp');
    expect(promptText.value).toBe('first');
    // Oldest entry reached: stays put and leaves the key alone.
    expect((await press('ArrowUp')).defaultPrevented).toBe(false);
    expect(promptText.value).toBe('first');

    await press('ArrowDown');
    expect(promptText.value).toBe('second');
    await press('ArrowDown');
    expect(promptText.value).toBe('my draft');
    // Navigation finished: ArrowDown is a normal cursor key again.
    expect((await press('ArrowDown')).defaultPrevented).toBe(false);
  });

  it('puts the caret at the end of the recalled text and reports it was applied', async () => {
    const { textarea, onTextApplied, press } = setup(['earlier prompt']);
    await press('ArrowUp');
    expect(textarea.selectionStart).toBe('earlier prompt'.length);
    expect(textarea.selectionEnd).toBe('earlier prompt'.length);
    expect(onTextApplied).toHaveBeenCalledTimes(1);
  });

  it('ignores ArrowUp when there is no history or the caret is below the first line', async () => {
    const empty = setup([], 'draft');
    expect((await empty.press('ArrowUp')).defaultPrevented).toBe(false);
    expect(empty.promptText.value).toBe('draft');

    const multiline = setup(['earlier'], 'line one\nline two');
    multiline.textarea.setSelectionRange(12, 12);
    expect((await multiline.press('ArrowUp')).defaultPrevented).toBe(false);
    expect(multiline.promptText.value).toBe('line one\nline two');
  });

  it('ignores ArrowDown while the caret is above the last line of a recalled prompt', async () => {
    const { promptText, textarea, press } = setup(['two\nlines', 'last']);
    await press('ArrowUp');
    await press('ArrowUp');
    expect(promptText.value).toBe('two\nlines');

    textarea.setSelectionRange(1, 1);
    expect((await press('ArrowDown')).defaultPrevented).toBe(false);
    expect(promptText.value).toBe('two\nlines');

    textarea.setSelectionRange(9, 9);
    await press('ArrowDown');
    expect(promptText.value).toBe('last');
  });

  it('leaves modified arrow keys alone', async () => {
    const { promptText, press } = setup(['earlier']);
    for (const init of [
      { shiftKey: true },
      { altKey: true },
      { ctrlKey: true },
      { metaKey: true }
    ]) {
      expect((await press('ArrowUp', init)).defaultPrevented).toBe(false);
    }
    expect(promptText.value).toBe('');
  });

  it('stops navigating after resetHistoryNavigation', async () => {
    const { api, promptText, press } = setup(['first', 'second']);
    await press('ArrowUp');
    expect(promptText.value).toBe('second');

    api.resetHistoryNavigation();
    expect((await press('ArrowDown')).defaultPrevented).toBe(false);
    expect(promptText.value).toBe('second');
    // A new ArrowUp starts again from the newest entry.
    await press('ArrowUp');
    expect(promptText.value).toBe('second');
  });
});
