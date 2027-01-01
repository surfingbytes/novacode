/**
 * Global search / command palette: result shapes, palette commands and the client-side
 * shortcut matching. Pure helpers so GlobalSearchModal and its composables only wire state.
 */

// types
import type { SearchResponse } from '@/@types/index';

export interface SearchResult {
  id: string;
  name: string;
  type:
    | 'workspace'
    | 'session'
    | 'orchestrator'
    | 'role-template'
    | 'automation'
    | 'settings'
    | 'command';
  workspaceId?: string;
  workspaceName?: string;
  updatedAt?: string;
}

export interface SearchResultsGrouped {
  workspaces: SearchResult[];
  sessions: SearchResult[];
  orchestrators: SearchResult[];
  roleTemplates: SearchResult[];
  automations: SearchResult[];
  settings: SearchResult[];
}

export type SearchGroupIcon =
  'command' | 'folder' | 'terminal' | 'layers' | 'clock' | 'ruler' | 'settings';

export interface SearchResultGroup {
  key: string;
  label: string;
  items: SearchResult[];
  icon: SearchGroupIcon;
}

export interface PaletteCommand {
  id: string;
  name: string;
  keywords: string[];
}

const SETTINGS_SEARCH_TERMS: string[] = [
  'setting',
  'settings',
  'general',
  'preferences',
  'preference',
  'config',
  'configuration',
  'appearance',
  'theme',
  'themes',
  'oled',
  'amoled',
  'dark',
  'light',
  'auto theme',
  'auto-theme',
  'notification',
  'notifications',
  'push',
  'git',
  'git identity',
  'ssh',
  'ssh key',
  'integrations',
  'integration',
  'agent auth',
  'authentication',
  'auth',
  'cursor',
  'claude',
  'mistral',
  'vibe',
  'api key',
  'token',
  'mcp',
  'mcp client',
  'mcp clients',
  'mcp server',
  'mcp servers',
  'model context protocol',
  'connectivity',
  'rules',
  'global rules',
  'shared rules',
  'templates'
];

const AUTOMATION_SEARCH_TERMS: string[] = [
  'automation',
  'automations',
  'workflow',
  'workflows',
  'schedule',
  'scheduled'
];

export function emptySearchResults(): SearchResultsGrouped {
  return {
    workspaces: [],
    sessions: [],
    orchestrators: [],
    roleTemplates: [],
    automations: [],
    settings: []
  };
}

/** Every whitespace-separated token of `query` must appear in the command name or keywords. */
export function commandMatches(command: PaletteCommand, query: string): boolean {
  if (!query) {
    return true;
  }
  const haystack = `${command.name} ${command.keywords.join(' ')}`.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token.length > 0)
    .every((token) => haystack.includes(token));
}

export function matchesSettingsQuery(rawQuery: string): boolean {
  const normalizedQuery = rawQuery.toLowerCase().trim();
  if (!normalizedQuery) {
    return false;
  }

  if (
    SETTINGS_SEARCH_TERMS.some(
      (term) => normalizedQuery.includes(term) || term.includes(normalizedQuery)
    )
  ) {
    return true;
  }

  const queryTokens = normalizedQuery.split(/\s+/).filter((token) => token.length >= 2);
  if (queryTokens.length === 0) {
    return false;
  }

  return queryTokens.some((token) => SETTINGS_SEARCH_TERMS.some((term) => term.includes(token)));
}

/**
 * Palette commands available in the current context: the global ones, workspace commands when a
 * workspace is open and "Find in conversation" on the session route.
 */
export function buildPaletteCommands(
  workspaceId: string,
  bSessionRoute: boolean
): PaletteCommand[] {
  const commands: PaletteCommand[] = [
    {
      id: 'workspaces',
      name: 'Go to Workspaces',
      keywords: ['home', 'workspaces', 'projects', 'list']
    },
    {
      id: 'automations',
      name: 'Go to Automations',
      keywords: ['automation', 'workflow', 'schedule']
    },
    {
      id: 'usage',
      name: 'Go to Usage',
      keywords: ['usage', 'cost', 'tokens']
    },
    {
      id: 'settings',
      name: 'Go to Settings',
      keywords: ['settings', 'preferences', 'config']
    },
    {
      id: 'global-rules',
      name: 'Settings → Rules',
      keywords: ['rules', 'global rules', 'shared rules']
    },
    {
      id: 'account',
      name: 'Go to Account',
      keywords: ['account', 'profile', 'user']
    },
    {
      id: 'integrations',
      name: 'Settings → Integrations',
      keywords: ['integrations', 'auth', 'cursor', 'claude', 'api key', 'token']
    },
    {
      id: 'shortcuts',
      name: 'Keyboard shortcuts',
      keywords: ['shortcuts', 'keys', 'hotkeys']
    }
  ];
  if (workspaceId) {
    commands.push(
      {
        id: 'ws-files',
        name: 'Open Files',
        keywords: ['files', 'editor', 'monaco']
      },
      {
        id: 'ws-git',
        name: 'Open Git',
        keywords: ['git', 'diff', 'commit']
      },
      {
        id: 'ws-rules',
        name: 'Open Rules',
        keywords: ['rules', 'cursor rules']
      },
      {
        id: 'ws-new-session',
        name: 'New session',
        keywords: ['new', 'session', 'chat', 'create']
      }
    );
  }
  if (bSessionRoute) {
    commands.push({
      id: 'find-in-chat',
      name: 'Find in conversation',
      keywords: ['find', 'search', 'chat', 'thread']
    });
  }
  return commands;
}

/** Commands matching `query` as result rows (all of them for an empty query). */
export function commandsToResults(commands: PaletteCommand[], query: string): SearchResult[] {
  return commands
    .filter((command) => commandMatches(command, query))
    .map((command) => ({
      id: `cmd:${command.id}`,
      name: command.name,
      type: 'command' as const
    }));
}

/**
 * Server response → grouped results, plus the client-side navigation shortcuts for non-entity
 * pages (Automations, Settings) when the query mentions them.
 */
export function groupSearchResponse(query: string, data: SearchResponse): SearchResultsGrouped {
  const normalizedQuery = query.toLowerCase();
  const settingsResults: SearchResult[] = [];
  const automationShortcutResults: SearchResult[] = [];

  if (AUTOMATION_SEARCH_TERMS.some((keyword) => normalizedQuery.includes(keyword))) {
    automationShortcutResults.push({
      id: 'automations',
      name: 'Automations',
      type: 'automation'
    });
  }

  if (matchesSettingsQuery(query)) {
    settingsResults.push({
      id: 'settings',
      name: 'Settings',
      type: 'settings'
    });
  }

  const serverAutomations = Array.isArray(data.automations) ? data.automations : [];
  const mergedAutomations = [
    ...automationShortcutResults,
    ...serverAutomations.filter((automation: SearchResult) => automation.id !== 'automations')
  ];

  return {
    workspaces: Array.isArray(data.workspaces) ? data.workspaces : [],
    sessions: Array.isArray(data.sessions) ? data.sessions : [],
    orchestrators: Array.isArray(data.orchestrators) ? data.orchestrators : [],
    roleTemplates: Array.isArray(data.roleTemplates) ? data.roleTemplates : [],
    automations: mergedAutomations,
    settings: settingsResults
  };
}

/**
 * Result groups in render order (commands → workspaces → sessions → orchestrators → automations
 * → roleTemplates → settings). Flattening the items gives the keyboard-navigation order, so
 * ArrowUp/Down and Enter map 1:1 onto what the user sees.
 */
export function buildResultGroups(
  commands: SearchResult[],
  results: SearchResultsGrouped
): SearchResultGroup[] {
  return [
    { key: 'commands', label: 'Commands', items: commands, icon: 'command' },
    { key: 'workspaces', label: 'Workspaces', items: results.workspaces, icon: 'folder' },
    { key: 'sessions', label: 'Sessions', items: results.sessions, icon: 'terminal' },
    { key: 'orchestrators', label: 'Orchestrators', items: results.orchestrators, icon: 'layers' },
    { key: 'automations', label: 'Automations', items: results.automations, icon: 'clock' },
    { key: 'roleTemplates', label: 'Rule Templates', items: results.roleTemplates, icon: 'ruler' },
    { key: 'settings', label: 'Settings', items: results.settings, icon: 'settings' }
  ];
}

export function resultKey(result: SearchResult): string {
  return `${result.type}:${result.id}`;
}
