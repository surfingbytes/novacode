/**
 * Recalls earlier prompts in the composer textarea with ArrowUp/ArrowDown, shell-history style.
 * Extracted from ChatComposer.vue.
 */

// node_modules
import { nextTick, ref, type Ref } from 'vue';

// -------------------------------------------------- Types --------------------------------------------------

export interface UsePromptHistoryOptions {
  promptText: Ref<string>;
  textareaEl: Ref<HTMLTextAreaElement | null>;
  /** Earlier prompts of the session (oldest → newest). */
  history: () => string[];
  /** Called after a recalled text has been put into the textarea (e.g. to resize it). */
  onTextApplied: () => void;
}

// -------------------------------------------------- Helpers --------------------------------------------------

function isCaretOnFirstLine(el: HTMLTextAreaElement): boolean {
  return !el.value.slice(0, el.selectionStart).includes('\n');
}

function isCaretOnLastLine(el: HTMLTextAreaElement): boolean {
  return !el.value.slice(el.selectionEnd).includes('\n');
}

function isModifiedOrComposing(e: KeyboardEvent): boolean {
  return e.isComposing || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey;
}

export function usePromptHistory(options: UsePromptHistoryOptions) {
  // -------------------------------------------------- Refs --------------------------------------------------
  /** Index into the history while navigating with ArrowUp/ArrowDown; null when not navigating. */
  const historyIndex = ref<number | null>(null);
  /** Draft saved on the first ArrowUp, restored when ArrowDown goes past the newest entry. */
  const historySavedDraft = ref('');

  // -------------------------------------------------- Methods --------------------------------------------------
  function resetHistoryNavigation(): void {
    historyIndex.value = null;
    historySavedDraft.value = '';
  }

  function applyHistoryText(text: string): void {
    options.promptText.value = text;
    void nextTick(() => {
      const el = options.textareaEl.value;
      if (el) {
        el.setSelectionRange(text.length, text.length);
      }
      options.onTextApplied();
    });
  }

  // ArrowUp recalls older prompts when the prompt is empty or the caret is on the first line.
  function onArrowUpKeydown(e: KeyboardEvent): void {
    if (isModifiedOrComposing(e)) {
      return;
    }
    const el = options.textareaEl.value;
    const history = options.history();
    if (!el || history.length === 0) {
      return;
    }
    if (el.value !== '' && !isCaretOnFirstLine(el)) {
      return;
    }
    let nextIndex: number;
    if (historyIndex.value === null) {
      historySavedDraft.value = options.promptText.value;
      nextIndex = history.length - 1;
    } else {
      nextIndex = historyIndex.value - 1;
    }
    if (nextIndex < 0) {
      return;
    }
    e.preventDefault();
    historyIndex.value = nextIndex;
    applyHistoryText(history[nextIndex]);
  }

  // ArrowDown steps to newer prompts while navigating; past the newest it restores the saved draft.
  function onArrowDownKeydown(e: KeyboardEvent): void {
    if (isModifiedOrComposing(e)) {
      return;
    }
    const el = options.textareaEl.value;
    if (!el || historyIndex.value === null || !isCaretOnLastLine(el)) {
      return;
    }
    e.preventDefault();
    const history = options.history();
    const nextIndex = historyIndex.value + 1;
    if (nextIndex >= history.length) {
      const draft = historySavedDraft.value;
      resetHistoryNavigation();
      applyHistoryText(draft);
      return;
    }
    historyIndex.value = nextIndex;
    applyHistoryText(history[nextIndex]);
  }

  return {
    // methods
    resetHistoryNavigation,
    onArrowUpKeydown,
    onArrowDownKeydown
  };
}
