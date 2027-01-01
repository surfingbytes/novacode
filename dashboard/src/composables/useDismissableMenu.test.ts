// @vitest-environment jsdom
// node_modules
import { beforeEach, describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';

// composables
import { useDismissableMenu } from './useDismissableMenu';

function mountMenu() {
  let menu!: ReturnType<typeof useDismissableMenu>;
  const Harness = defineComponent({
    setup() {
      menu = useDismissableMenu();
      return () =>
        h('div', { ref: menu.menuRef, class: 'menu' }, [h('button', { class: 'inside' })]);
    }
  });
  const wrapper = mount(Harness, { attachTo: document.getElementById('app')! });
  return { wrapper, menu };
}

describe('useDismissableMenu', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div><button id="outside"></button>';
  });

  it('toggles and closes', () => {
    const { menu } = mountMenu();
    expect(menu.bMenuOpen.value).toBe(false);
    menu.toggleMenu();
    expect(menu.bMenuOpen.value).toBe(true);
    menu.toggleMenu();
    expect(menu.bMenuOpen.value).toBe(false);
    menu.toggleMenu();
    menu.closeMenu();
    expect(menu.bMenuOpen.value).toBe(false);
  });

  it('stays open on a click inside and closes on a click outside', () => {
    const { wrapper, menu } = mountMenu();
    menu.toggleMenu();
    (wrapper.get('.inside').element as HTMLElement).click();
    expect(menu.bMenuOpen.value).toBe(true);
    document.getElementById('outside')!.click();
    expect(menu.bMenuOpen.value).toBe(false);
  });

  it('closes on Escape only', () => {
    const { menu } = mountMenu();
    menu.toggleMenu();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(menu.bMenuOpen.value).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(menu.bMenuOpen.value).toBe(false);
  });

  it('stops listening once unmounted', () => {
    const { wrapper, menu } = mountMenu();
    wrapper.unmount();
    menu.toggleMenu();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(menu.bMenuOpen.value).toBe(true);
  });
});
