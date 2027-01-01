/**
 * Composer textarea autosize + compact (mobile portrait) layout: the textarea grows with its
 * content up to a cap, and on narrow portrait screens a prompt that no longer fits next to the
 * mode picker and attach button moves onto its own row.
 * Extracted from ChatComposer.vue.
 */

// node_modules
import { computed, nextTick, onMounted, onUnmounted, ref, watch, type Ref } from 'vue';

// -------------------------------------------------- Constants --------------------------------------------------

const PROMPT_SINGLE_LINE_HEIGHT = 32;
const PROMPT_MAX_HEIGHT = 160;
const PROMPT_COMPACT_QUERY = '(max-width: 767px) and (orientation: portrait)';

// -------------------------------------------------- Types --------------------------------------------------

export interface UsePromptAutosizeOptions {
  promptText: Ref<string>;
  textareaEl: Ref<HTMLTextAreaElement | null>;
  /** Box around the textarea; holds the `.prompt-mode` and `.prompt-attach` controls. */
  promptInputBoxRef: Ref<HTMLElement | null>;
}

export function usePromptAutosize(options: UsePromptAutosizeOptions) {
  // -------------------------------------------------- Refs --------------------------------------------------
  const bPromptMultiline = ref(false);
  const bPromptCompactLayout = ref(false);
  let promptCompactMql: MediaQueryList | null = null;
  let promptInputResizeObserver: ResizeObserver | null = null;
  let promptInputObservedWidth = 0;

  // -------------------------------------------------- Computed --------------------------------------------------
  const bPromptUseCompactMultiline = computed(
    () => bPromptCompactLayout.value && bPromptMultiline.value
  );

  // -------------------------------------------------- Methods --------------------------------------------------
  function syncPromptLayoutBreakpoint(): void {
    const wasCompact = bPromptCompactLayout.value;
    bPromptCompactLayout.value =
      promptCompactMql?.matches ?? window.matchMedia(PROMPT_COMPACT_QUERY).matches;
    if (wasCompact !== bPromptCompactLayout.value) {
      void nextTick(() => resizeTextarea());
    }
  }

  function measurePromptMultiline(el: HTMLTextAreaElement): boolean {
    if (!bPromptCompactLayout.value) return false;
    if (options.promptText.value.includes('\n')) return true;

    const box = options.promptInputBoxRef.value;
    if (!box) return false;

    const modeEl = box.querySelector<HTMLElement>('.prompt-mode');
    const attachEl = box.querySelector<HTMLElement>('.prompt-attach');
    const modeWidth = modeEl?.offsetWidth ?? 0;
    const attachWidth = attachEl?.offsetWidth ?? 36;
    const boxStyles = getComputedStyle(box);
    const padL = parseFloat(boxStyles.paddingLeft);
    const padR = parseFloat(boxStyles.paddingRight);
    const inlineWidth = box.clientWidth - modeWidth - attachWidth - padL - padR - 8;

    const savedWidth = el.style.width;
    const savedHeight = el.style.height;
    el.style.width = `${Math.max(inlineWidth, 0)}px`;
    el.style.height = '0px';
    const naturalHeight = el.scrollHeight;
    el.style.width = savedWidth;
    el.style.height = savedHeight;

    return naturalHeight > PROMPT_SINGLE_LINE_HEIGHT + 1;
  }

  function applyTextareaHeight(el: HTMLTextAreaElement): void {
    el.style.height = '0px';
    const height = Math.min(
      Math.max(el.scrollHeight, PROMPT_SINGLE_LINE_HEIGHT),
      PROMPT_MAX_HEIGHT
    );
    el.style.height = `${height}px`;
  }

  function resizeTextarea(): void {
    const el = options.textareaEl.value;
    if (!el) return;

    const nextMultiline = measurePromptMultiline(el);
    const multilineChanged = bPromptMultiline.value !== nextMultiline;
    bPromptMultiline.value = nextMultiline;

    if (multilineChanged) {
      void nextTick(() => {
        requestAnimationFrame(() => {
          if (options.textareaEl.value) applyTextareaHeight(options.textareaEl.value);
        });
      });
      return;
    }

    applyTextareaHeight(el);
  }

  function observePromptInputBox(): void {
    promptInputResizeObserver?.disconnect();
    promptInputResizeObserver = null;
    const box = options.promptInputBoxRef.value;
    if (!box) return;
    promptInputObservedWidth = box.clientWidth;
    promptInputResizeObserver = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0;
      if (Math.abs(width - promptInputObservedWidth) < 1) return;
      promptInputObservedWidth = width;
      resizeTextarea();
    });
    promptInputResizeObserver.observe(box);
  }

  // -------------------------------------------------- Watchers --------------------------------------------------
  watch(options.promptText, () => {
    void nextTick(() => resizeTextarea());
  });

  // -------------------------------------------------- Lifecycle --------------------------------------------------
  onMounted(() => {
    promptCompactMql = window.matchMedia(PROMPT_COMPACT_QUERY);
    syncPromptLayoutBreakpoint();
    promptCompactMql.addEventListener('change', syncPromptLayoutBreakpoint);
    void nextTick(() => {
      resizeTextarea();
      observePromptInputBox();
    });
  });

  onUnmounted(() => {
    promptInputResizeObserver?.disconnect();
    promptInputResizeObserver = null;
    if (promptCompactMql) {
      promptCompactMql.removeEventListener('change', syncPromptLayoutBreakpoint);
      promptCompactMql = null;
    }
  });

  return {
    // data
    bPromptUseCompactMultiline,
    // methods
    resizeTextarea,
    observePromptInputBox
  };
}
