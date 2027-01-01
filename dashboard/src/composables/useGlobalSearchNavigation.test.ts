// @vitest-environment jsdom
// node_modules
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';

// composables
import { useGlobalSearchNavigation } from './useGlobalSearchNavigation';

const Blank = { template: '<div />' };

async function setup(
  path: string
): Promise<{ router: Router; nav: ReturnType<typeof useGlobalSearchNavigation> }> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'workspaces', component: Blank },
      { path: '/settings', name: 'settings', component: Blank },
      { path: '/automations', name: 'automations', component: Blank },
      { path: '/workspaces/:id', name: 'workspace-sessions', component: Blank },
      { path: '/workspaces/:id/files', name: 'workspace-files', component: Blank },
      { path: '/workspaces/:id/sessions/:sessionId', name: 'session', component: Blank },
      {
        path: '/workspaces/:id/orchestrators/:orchestratorId',
        name: 'orchestrator',
        component: Blank
      }
    ]
  });
  await router.push(path);
  await router.isReady();
  let nav!: ReturnType<typeof useGlobalSearchNavigation>;
  mount(
    defineComponent({
      setup() {
        nav = useGlobalSearchNavigation();
        return () => h('div');
      }
    }),
    { global: { plugins: [router] } }
  );
  return { router, nav };
}

describe('useGlobalSearchNavigation', () => {
  it('scopes palette commands to the current route', async () => {
    const home = await setup('/');
    expect(home.nav.paletteCommands.value.some((command) => command.id.startsWith('ws-'))).toBe(
      false
    );

    const session = await setup('/workspaces/w1/sessions/s1');
    const ids = session.nav.paletteCommands.value.map((command) => command.id);
    expect(ids).toContain('ws-files');
    expect(ids).toContain('find-in-chat');
  });

  it('routes entity results to their pages', async () => {
    const { router, nav } = await setup('/');
    const push = vi.spyOn(router, 'push');

    nav.openResult({ id: 'w1', name: 'W', type: 'workspace' });
    nav.openResult({ id: 's1', name: 'S', type: 'session', workspaceId: 'w1' });
    nav.openResult({ id: 'o1', name: 'O', type: 'orchestrator', workspaceId: 'w1' });
    nav.openResult({ id: 'r1', name: 'R', type: 'role-template' });
    nav.openResult({ id: 'a1', name: 'A', type: 'automation' });
    nav.openResult({ id: 'settings', name: 'Settings', type: 'settings' });

    expect(push.mock.calls.map((call) => call[0])).toEqual([
      { name: 'workspace-sessions', params: { id: 'w1' } },
      { name: 'session', params: { id: 'w1', sessionId: 's1' } },
      { name: 'orchestrator', params: { id: 'w1', orchestratorId: 'o1' } },
      { name: 'settings', query: { tab: 'templates' } },
      '/automations',
      '/settings'
    ]);
  });

  it('skips session results without a workspace', async () => {
    const { router, nav } = await setup('/');
    const push = vi.spyOn(router, 'push');
    nav.openResult({ id: 's1', name: 'S', type: 'session' });
    expect(push).not.toHaveBeenCalled();
  });

  it('opens Files as a session tab on the session route, as a page elsewhere', async () => {
    const session = await setup('/workspaces/w1/sessions/s1');
    const sessionPush = vi.spyOn(session.router, 'push');
    session.nav.openResult({ id: 'cmd:ws-files', name: 'Open Files', type: 'command' });
    expect(sessionPush).toHaveBeenCalledWith({
      name: 'session',
      params: { id: 'w1', sessionId: 's1' },
      query: { tab: 'files' }
    });

    const workspace = await setup('/workspaces/w1');
    const workspacePush = vi.spyOn(workspace.router, 'push');
    workspace.nav.openResult({ id: 'cmd:ws-files', name: 'Open Files', type: 'command' });
    expect(workspacePush).toHaveBeenCalledWith({ name: 'workspace-files', params: { id: 'w1' } });
  });

  it('dispatches window events for in-place commands', async () => {
    const { router, nav } = await setup('/workspaces/w1');
    const push = vi.spyOn(router, 'push');
    const events: string[] = [];
    const record = (event: Event): number => events.push(event.type);
    const names = ['novacode:new-session', 'novacode:find-in-chat', 'novacode:open-shortcuts'];
    names.forEach((name) => window.addEventListener(name, record));

    nav.openResult({ id: 'cmd:ws-new-session', name: 'New session', type: 'command' });
    nav.openResult({ id: 'cmd:find-in-chat', name: 'Find', type: 'command' });
    nav.openResult({ id: 'cmd:shortcuts', name: 'Shortcuts', type: 'command' });

    names.forEach((name) => window.removeEventListener(name, record));
    expect(events).toEqual(names);
    expect(push).not.toHaveBeenCalled();
  });
});
