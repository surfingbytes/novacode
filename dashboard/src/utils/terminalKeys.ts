/**
 * Control sequences for the on-screen terminal key bar (touch devices have no
 * Ctrl / Esc keys on the soft keyboard).
 */

export type TerminalKeyId = 'ctrl-c' | 'esc' | 'tab' | 'up' | 'down' | 'enter' | 'ctrl-d';

export interface TerminalKey {
  id: TerminalKeyId;
  label: string;
  title: string;
}

export const TERMINAL_KEYS: readonly TerminalKey[] = [
  { id: 'ctrl-c', label: 'Ctrl+C', title: 'Interrupt (Ctrl+C)' },
  { id: 'esc', label: 'Esc', title: 'Escape' },
  { id: 'tab', label: 'Tab', title: 'Tab' },
  { id: 'up', label: '↑', title: 'Arrow up' },
  { id: 'down', label: '↓', title: 'Arrow down' },
  { id: 'enter', label: 'Enter', title: 'Enter' },
  { id: 'ctrl-d', label: 'Ctrl+D', title: 'End of input (Ctrl+D)' }
];

/** Bytes a key sends. Arrows differ when the program enabled application cursor keys (vim, less). */
export function terminalKeySequence(id: TerminalKeyId, bApplicationCursorKeys = false): string {
  switch (id) {
    case 'ctrl-c':
      return '\x03';
    case 'ctrl-d':
      return '\x04';
    case 'esc':
      return '\x1b';
    case 'tab':
      return '\t';
    case 'enter':
      return '\r';
    case 'up':
      return bApplicationCursorKeys ? '\x1bOA' : '\x1b[A';
    case 'down':
      return bApplicationCursorKeys ? '\x1bOB' : '\x1b[B';
  }
}

/**
 * Apply a held Ctrl to typed input: a single letter (or @ [ \ ] ^ _) becomes its
 * control character, e.g. "c" → 0x03. Anything else passes through unchanged.
 */
export function applyCtrlModifier(data: string): string {
  if (data.length !== 1) {
    return data;
  }
  const code = data.toUpperCase().charCodeAt(0);
  if (code >= 0x40 && code <= 0x5f) {
    return String.fromCharCode(code & 0x1f);
  }
  return data;
}
