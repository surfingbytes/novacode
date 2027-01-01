// node_modules
import { describe, expect, it } from 'vitest';

// utils
import {
  buildPaletteCommands,
  buildResultGroups,
  commandMatches,
  commandsToResults,
  emptySearchResults,
  groupSearchResponse,
  matchesSettingsQuery,
  resultKey,
  type SearchResult
} from './globalSearch';

// types
import type { SearchResponse } from '@/@types/index';

function emptyResponse(): SearchResponse {
  return { workspaces: [], sessions: [], orchestrators: [], roleTemplates: [], automations: [] };
}

describe('commandMatches', () => {
  const command = { id: 'ws-git', name: 'Open Git', keywords: ['git', 'diff', 'commit'] };

  it('matches everything for an empty query', () => {
    expect(commandMatches(command, '')).toBe(true);
  });

  it('requires every token in the name or keywords, case-insensitively', () => {
    expect(commandMatches(command, 'OPEN  diff')).toBe(true);
    expect(commandMatches(command, 'open files')).toBe(false);
  });
});

describe('matchesSettingsQuery', () => {
  it('rejects blank queries', () => {
    expect(matchesSettingsQuery('   ')).toBe(false);
  });

  it('matches terms contained in the query and prefixes of terms', () => {
    expect(matchesSettingsQuery('my THEME please')).toBe(true);
    expect(matchesSettingsQuery('notif')).toBe(true);
  });

  it('matches when any token of two or more characters is part of a term', () => {
    expect(matchesSettingsQuery('zzz ssh')).toBe(true);
    expect(matchesSettingsQuery('zzz qqq')).toBe(false);
  });
});

describe('buildPaletteCommands', () => {
  const ids = (workspaceId: string, bSessionRoute: boolean): string[] =>
    buildPaletteCommands(workspaceId, bSessionRoute).map((command) => command.id);

  it('offers only the global commands outside a workspace', () => {
    expect(ids('', false)).toEqual([
      'workspaces',
      'automations',
      'usage',
      'settings',
      'global-rules',
      'account',
      'integrations',
      'shortcuts'
    ]);
  });

  it('appends workspace commands and find-in-chat on the session route', () => {
    expect(ids('ws-1', false).slice(8)).toEqual([
      'ws-files',
      'ws-git',
      'ws-rules',
      'ws-new-session'
    ]);
    expect(ids('ws-1', true).at(-1)).toBe('find-in-chat');
  });
});

describe('commandsToResults', () => {
  it('filters by query and prefixes ids with cmd:', () => {
    expect(commandsToResults(buildPaletteCommands('', false), 'usage')).toEqual([
      { id: 'cmd:usage', name: 'Go to Usage', type: 'command' }
    ]);
  });
});

describe('groupSearchResponse', () => {
  it('passes server groups through and adds no shortcuts for an unrelated query', () => {
    const data: SearchResponse = {
      ...emptyResponse(),
      workspaces: [{ id: 'w1', name: 'zebra', type: 'workspace' }]
    };
    expect(groupSearchResponse('zebra', data)).toEqual({
      ...emptySearchResults(),
      workspaces: data.workspaces
    });
  });

  it('puts the Automations shortcut first and drops a server duplicate of it', () => {
    const data: SearchResponse = {
      ...emptyResponse(),
      automations: [
        { id: 'automations', name: 'dup', type: 'automation' },
        { id: 'a1', name: 'Nightly workflow', type: 'automation' }
      ]
    };
    expect(groupSearchResponse('Workflow', data).automations).toEqual([
      { id: 'automations', name: 'Automations', type: 'automation' },
      { id: 'a1', name: 'Nightly workflow', type: 'automation' }
    ]);
  });

  it('adds the Settings shortcut for settings-like queries', () => {
    expect(groupSearchResponse('theme', emptyResponse()).settings).toEqual([
      { id: 'settings', name: 'Settings', type: 'settings' }
    ]);
  });

  it('tolerates missing groups in the response', () => {
    expect(groupSearchResponse('zzz', {} as SearchResponse)).toEqual(emptySearchResults());
  });
});

describe('buildResultGroups', () => {
  it('orders groups as rendered so the flattened items give the keyboard order', () => {
    const item = (id: string, type: SearchResult['type']): SearchResult => ({ id, name: id, type });
    const groups = buildResultGroups([item('cmd:x', 'command')], {
      workspaces: [item('w', 'workspace')],
      sessions: [item('s', 'session')],
      orchestrators: [item('o', 'orchestrator')],
      roleTemplates: [item('r', 'role-template')],
      automations: [item('a', 'automation')],
      settings: [item('settings', 'settings')]
    });

    expect(groups.map((group) => group.label)).toEqual([
      'Commands',
      'Workspaces',
      'Sessions',
      'Orchestrators',
      'Automations',
      'Rule Templates',
      'Settings'
    ]);
    expect(groups.flatMap((group) => group.items).map(resultKey)).toEqual([
      'command:cmd:x',
      'workspace:w',
      'session:s',
      'orchestrator:o',
      'automation:a',
      'role-template:r',
      'settings:settings'
    ]);
  });
});
