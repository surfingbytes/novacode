// node_modules
import { computed, type ComputedRef } from 'vue';
import { useRouter, useRoute } from 'vue-router';

// utils
import { buildPaletteCommands, type PaletteCommand, type SearchResult } from '@/utils/globalSearch';

/**
 * Route-aware side of the global search: which palette commands apply to the current route and
 * where a picked result (entity or command) leads. Must be called from a component `setup`.
 */
export function useGlobalSearchNavigation(): {
  paletteCommands: ComputedRef<PaletteCommand[]>;
  openResult: (result: SearchResult) => void;
} {
  const router = useRouter();
  const route = useRoute();

  const currentWorkspaceId = computed((): string => {
    const id = route.params.id;
    return typeof id === 'string' ? id : '';
  });

  const paletteCommands = computed<PaletteCommand[]>(() =>
    buildPaletteCommands(currentWorkspaceId.value, route.name === 'session')
  );

  function runPaletteCommand(commandId: string): void {
    const workspaceId = currentWorkspaceId.value;
    switch (commandId) {
      case 'workspaces':
        void router.push({ name: 'workspaces' });
        break;
      case 'automations':
        void router.push('/automations');
        break;
      case 'usage':
        void router.push('/usage');
        break;
      case 'settings':
        void router.push('/settings');
        break;
      case 'global-rules':
        void router.push({ name: 'settings', query: { tab: 'rules' } });
        break;
      case 'account':
        void router.push('/account');
        break;
      case 'integrations':
        void router.push({ name: 'settings', query: { tab: 'integrations' } });
        break;
      case 'ws-files':
        if (route.name === 'session' && workspaceId && typeof route.params.sessionId === 'string') {
          void router.push({
            name: 'session',
            params: { id: workspaceId, sessionId: route.params.sessionId },
            query: { tab: 'files' }
          });
        } else if (workspaceId) {
          void router.push({ name: 'workspace-files', params: { id: workspaceId } });
        }
        break;
      case 'ws-git':
        if (workspaceId) {
          void router.push({ name: 'workspace-git', params: { id: workspaceId } });
        }
        break;
      case 'ws-rules':
        if (workspaceId) {
          void router.push({ name: 'workspace-rules', params: { id: workspaceId } });
        }
        break;
      case 'ws-new-session':
        if (route.name === 'session' || route.name === 'workspace-sessions') {
          window.dispatchEvent(new CustomEvent('novacode:new-session'));
        } else if (workspaceId) {
          void router.push({
            name: 'workspace-sessions',
            params: { id: workspaceId },
            query: { newSession: '1' }
          });
        }
        break;
      case 'find-in-chat':
        window.dispatchEvent(new CustomEvent('novacode:find-in-chat'));
        break;
      case 'shortcuts':
        window.dispatchEvent(new CustomEvent('novacode:open-shortcuts'));
        break;
      default:
        break;
    }
  }

  function openResult(result: SearchResult): void {
    switch (result.type) {
      case 'command': {
        const commandId = result.id.startsWith('cmd:') ? result.id.slice(4) : result.id;
        runPaletteCommand(commandId);
        break;
      }
      case 'workspace':
        void router.push({ name: 'workspace-sessions', params: { id: result.id } });
        break;
      case 'session':
        if (result.workspaceId) {
          void router.push({
            name: 'session',
            params: { id: result.workspaceId, sessionId: result.id }
          });
        }
        break;
      case 'orchestrator':
        if (result.workspaceId) {
          void router.push({
            name: 'orchestrator',
            params: { id: result.workspaceId, orchestratorId: result.id }
          });
        }
        break;
      case 'role-template':
        void router.push({ name: 'settings', query: { tab: 'templates' } });
        break;
      case 'automation':
        void router.push('/automations');
        break;
      case 'settings':
        void router.push('/settings');
        break;
    }
  }

  return { paletteCommands, openResult };
}
