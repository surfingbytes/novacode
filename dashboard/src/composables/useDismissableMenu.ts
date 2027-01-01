/**
 * Popup menu open state that closes on a click outside its root element or on Escape.
 * Extracted from ChatComposer.vue.
 */

// node_modules
import { onMounted, onUnmounted, ref } from 'vue';

export function useDismissableMenu() {
  // -------------------------------------------------- Refs --------------------------------------------------
  /** Root element holding both the trigger and the popup; clicks inside it keep the menu open. */
  const menuRef = ref<HTMLElement | null>(null);
  const bMenuOpen = ref(false);

  // -------------------------------------------------- Methods --------------------------------------------------
  function toggleMenu(): void {
    bMenuOpen.value = !bMenuOpen.value;
  }

  function closeMenu(): void {
    bMenuOpen.value = false;
  }

  function handleDocumentClick(e: MouseEvent): void {
    const el = menuRef.value;
    if (bMenuOpen.value && el && !el.contains(e.target as Node)) {
      closeMenu();
    }
  }

  function handleDocumentKeydown(e: KeyboardEvent): void {
    if (e.key !== 'Escape') return;
    closeMenu();
  }

  // -------------------------------------------------- Lifecycle --------------------------------------------------
  onMounted(() => {
    document.addEventListener('click', handleDocumentClick);
    document.addEventListener('keydown', handleDocumentKeydown);
  });

  onUnmounted(() => {
    document.removeEventListener('click', handleDocumentClick);
    document.removeEventListener('keydown', handleDocumentKeydown);
  });

  return {
    // data
    menuRef,
    bMenuOpen,
    // methods
    toggleMenu,
    closeMenu
  };
}
