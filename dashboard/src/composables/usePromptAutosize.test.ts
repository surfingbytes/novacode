// @vitest-environment jsdom
// node_modules
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';

// composables
import { usePromptAutosize } from './usePromptAutosize';

type MqlListener = () => void;

let bCompact = false;
let mqlListeners: MqlListener[] = [];
let scrollHeight = 0;
let resizeCallbacks: ResizeObserverCallback[] = [];
let disconnectCount = 0;

function setCompact(next: boolean): void {
  bCompact = next;
  mqlListeners.forEach((listener) => listener());
}

function mountPrompt(text = '') {
  const promptText = ref(text);
  let api!: ReturnType<typeof usePromptAutosize>;
  const Harness = defineComponent({
    setup() {
      const textareaEl = ref<HTMLTextAreaElement | null>(null);
      const promptInputBoxRef = ref<HTMLElement | null>(null);
      api = usePromptAutosize({ promptText, textareaEl, promptInputBoxRef });
      return () =>
        h('div', { ref: promptInputBoxRef }, [
          h('div', { class: 'prompt-mode' }),
          h('textarea', { ref: textareaEl }),
          h('button', { class: 'prompt-attach' })
        ]);
    }
  });
  const wrapper = mount(Harness, { attachTo: document.getElementById('app')! });
  const textarea = wrapper.get('textarea').element as HTMLTextAreaElement;
  return { wrapper, api, promptText, textarea };
}

/** Lets the nextTick → requestAnimationFrame chain of a layout switch settle. */
async function settle(): Promise<void> {
  await nextTick();
  await nextTick();
  await new Promise((resolve) => setTimeout(resolve, 30));
}

describe('usePromptAutosize', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
    bCompact = false;
    mqlListeners = [];
    scrollHeight = 0;
    resizeCallbacks = [];
    disconnectCount = 0;
    vi.stubGlobal('matchMedia', (query: string) => ({
      get matches() {
        return bCompact;
      },
      media: query,
      addEventListener: (_type: string, listener: MqlListener) => mqlListeners.push(listener),
      removeEventListener: (_type: string, listener: MqlListener) => {
        mqlListeners = mqlListeners.filter((l) => l !== listener);
      }
    }));
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          resizeCallbacks.push(callback);
        }
        observe(): void {
          return;
        }
        unobserve(): void {
          return;
        }
        disconnect(): void {
          disconnectCount += 1;
        }
      }
    );
    vi.spyOn(HTMLTextAreaElement.prototype, 'scrollHeight', 'get').mockImplementation(
      () => scrollHeight
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('keeps a single line at the minimum height and caps tall content', async () => {
    const { api, textarea } = mountPrompt();
    await settle();
    expect(textarea.style.height).toBe('32px');

    scrollHeight = 90;
    api.resizeTextarea();
    expect(textarea.style.height).toBe('90px');

    scrollHeight = 500;
    api.resizeTextarea();
    expect(textarea.style.height).toBe('160px');
  });

  it('resizes when the prompt text changes', async () => {
    const { promptText, textarea } = mountPrompt();
    await settle();
    scrollHeight = 64;
    promptText.value = 'a\nb\nc';
    await settle();
    expect(textarea.style.height).toBe('64px');
  });

  it('never uses the multiline layout outside the compact breakpoint', async () => {
    const { api } = mountPrompt('line one\nline two');
    await settle();
    expect(api.bPromptUseCompactMultiline.value).toBe(false);
  });

  it('switches to the multiline layout in compact mode for a prompt with a newline', async () => {
    bCompact = true;
    const { api, promptText } = mountPrompt('one line');
    await settle();
    expect(api.bPromptUseCompactMultiline.value).toBe(false);

    promptText.value = 'line one\nline two';
    await settle();
    expect(api.bPromptUseCompactMultiline.value).toBe(true);
  });

  it('switches to the multiline layout in compact mode when one line wraps', async () => {
    bCompact = true;
    const { api, promptText, textarea } = mountPrompt('short');
    await settle();
    expect(api.bPromptUseCompactMultiline.value).toBe(false);

    scrollHeight = 52;
    promptText.value = 'a long prompt that wraps next to the mode picker';
    await settle();
    expect(api.bPromptUseCompactMultiline.value).toBe(true);
    // The measuring pass restores the inline width it borrowed.
    expect(textarea.style.width).toBe('');
    expect(textarea.style.height).toBe('52px');
  });

  it('follows the breakpoint when it changes after mount', async () => {
    const { api } = mountPrompt('line one\nline two');
    await settle();
    setCompact(true);
    await settle();
    expect(api.bPromptUseCompactMultiline.value).toBe(true);
    setCompact(false);
    await settle();
    expect(api.bPromptUseCompactMultiline.value).toBe(false);
  });

  it('resizes when the input box width changes and cleans up on unmount', async () => {
    const { wrapper, textarea } = mountPrompt();
    await settle();
    expect(resizeCallbacks).toHaveLength(1);

    scrollHeight = 72;
    const entry = { contentRect: { width: 0.5 } } as ResizeObserverEntry;
    resizeCallbacks[0]([entry], {} as ResizeObserver);
    // Sub-pixel change: ignored.
    expect(textarea.style.height).toBe('32px');
    const wider = { contentRect: { width: 320 } } as ResizeObserverEntry;
    resizeCallbacks[0]([wider], {} as ResizeObserver);
    expect(textarea.style.height).toBe('72px');

    wrapper.unmount();
    expect(disconnectCount).toBe(1);
    expect(mqlListeners).toHaveLength(0);
  });
});
