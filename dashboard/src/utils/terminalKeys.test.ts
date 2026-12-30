// node_modules
import { describe, expect, it } from 'vitest';

// utils
import { applyCtrlModifier, terminalKeySequence } from '@/utils/terminalKeys';

describe('terminalKeySequence', () => {
  it('maps keys to control bytes', () => {
    expect(terminalKeySequence('ctrl-c')).toBe('\x03');
    expect(terminalKeySequence('ctrl-d')).toBe('\x04');
    expect(terminalKeySequence('esc')).toBe('\x1b');
    expect(terminalKeySequence('tab')).toBe('\t');
    expect(terminalKeySequence('enter')).toBe('\r');
  });

  it('switches arrows to application cursor sequences', () => {
    expect(terminalKeySequence('up')).toBe('\x1b[A');
    expect(terminalKeySequence('down')).toBe('\x1b[B');
    expect(terminalKeySequence('up', true)).toBe('\x1bOA');
    expect(terminalKeySequence('down', true)).toBe('\x1bOB');
  });
});

describe('applyCtrlModifier', () => {
  it('turns a single letter into its control character', () => {
    expect(applyCtrlModifier('c')).toBe('\x03');
    expect(applyCtrlModifier('C')).toBe('\x03');
    expect(applyCtrlModifier('z')).toBe('\x1a');
    expect(applyCtrlModifier('[')).toBe('\x1b');
  });

  it('passes other input through unchanged', () => {
    expect(applyCtrlModifier('1')).toBe('1');
    expect(applyCtrlModifier('ab')).toBe('ab');
    expect(applyCtrlModifier('\r')).toBe('\r');
    expect(applyCtrlModifier('')).toBe('');
  });
});
