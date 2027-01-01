// node_modules
import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';

// classes
import { orchestratorApi, sessionsApi, workspaceApi, buildSessionsWsUrl, isApiUnreachableError } from '@/classes/api';
import { createManagedSocket, type ManagedSocket } from '@/lib/wsClient';
import { readListCache, writeListCache } from '@/lib/listCache';

// stores
import { useNotificationsStore } from '@/stores/notifications';
import { useOrchestratorsStore } from '@/stores/orchestrators';
import { useSessionSpecsStore } from '@/stores/sessionSpecs';
import { forgetLocalStateForId } from '@/lib/sessionLocalState';
import { subtasksFromStoredJson } from '@/utils/orchestratorPayload';
import { orchestratorInputTargetId } from '@/utils/orchestratorProgress';
import { isViewingSession } from '@/utils/sessionUnread';

// types
import type {
  AutomationRunFinishedMessage,
  Workspace,
  CreateWorkspacePayload,
  UpdateWorkspacePayload,
  Session,
  Orchestrator,
  OrchestratorSummary,
  SessionSpecStatus
} from '@/@types/index';

const LIST_RETRY_DELAYS_MS = [1000, 3000];
/** Busy/unread updates can arrive several times a second; batch the list cache writes. */
const LIST_CACHE_WRITE_DELAY_MS = 1000;

/** A live session event recorded while a list fetch is in flight, re-applied on its result. */
type SessionListEvent =
  | { type: 'upsert'; session: Session }
  | { type: 'deleted'; id: string }
  | { type: 'busy'; id: string; busy: boolean; busySubagents?: Session['busySubagents'] };

/** Applies an event to a list without side effects (notifications, read sync). */
function applySessionListEvent(sessions: Session[], event: SessionListEvent): Session[] {
  if (event.type === 'deleted') {
    return sessions.filter((session) => session.id !== event.id);
  }
  if (event.type === 'busy') {
    return sessions.map((session) =>
      session.id === event.id
        ? {
            ...session,
            busy: event.busy,
            busySubagents: event.busy ? (event.busySubagents ?? session.busySubagents ?? null) : null
          }
        : session
    );
  }
  const index = sessions.findIndex((session) => session.id === event.session.id);
  if (index === -1) {
    return [event.session, ...sessions];
  }
  const updated = [...sessions];
  updated[index] = { ...sessions[index], ...event.session };
  return updated;
}
const NOTIFICATION_QUESTION_MAX_LENGTH = 140;

function truncateText(text: string, maxLength: number): string {
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

/** Retries dropped connections / gateway errors so a wake-from-sleep blip does not stick as a load failure. */
async function withUnreachableRetry<T>(request: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await request();
    } catch (error) {
      const delayMs = LIST_RETRY_DELAYS_MS[attempt];
      if (delayMs === undefined || !isApiUnreachableError(error)) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

export const useWorkspacesStore = defineStore('workspaces', () => {
  // -------------------------------------------------- Refs --------------------------------------------------
  // Seeded from the last known lists so a cold start renders before the network answers;
  // the `*Initialized` flags stay false until a real fetch, so awaiting callers get fresh data.
  const workspaces = ref<Workspace[]>(readListCache<Workspace>('workspaces') ?? []);
  const bIsLoading = ref<boolean>(false);
  const bWorkspacesLoadFailed = ref<boolean>(false);

  // Sessions (global + active workspace derived views)
  const activeWorkspaceId = ref<string | null>(null);
  const allSessions = ref<Session[]>(readListCache<Session>('sessions') ?? []);
  const bSessionsLoading = ref<boolean>(false);
  const bSessionsLoadFailed = ref<boolean>(false);

  let sessionSocket: ManagedSocket | null = null;
  let sessionsInitialized = false;
  let workspacesInitialized = false;
  let workspacesInitPromise: Promise<void> | null = null;
  let sessionsInitPromise: Promise<void> | null = null;
  const listCacheTimers = new Map<'workspaces' | 'sessions', ReturnType<typeof setTimeout>>();
  /** One journal per in-flight `fetchAllSessions`; `null` = a snapshot superseded that fetch. */
  const pendingListJournals = new Set<{ events: SessionListEvent[] | null }>();

  function journalSessionEvent(event: SessionListEvent): void {
    for (const journal of pendingListJournals) {
      journal.events?.push(event);
    }
  }

  function scheduleListCacheWrite(name: 'workspaces' | 'sessions', read: () => unknown[]): void {
    if (listCacheTimers.has(name)) return;
    listCacheTimers.set(
      name,
      setTimeout(() => {
        listCacheTimers.delete(name);
        writeListCache(name, read());
      }, LIST_CACHE_WRITE_DELAY_MS)
    );
  }

  // deep: 1 also catches in-place index writes and pushes
  watch(workspaces, () => scheduleListCacheWrite('workspaces', () => workspaces.value), { deep: 1 });
  watch(allSessions, () => scheduleListCacheWrite('sessions', () => allSessions.value), { deep: 1 });

  // -------------------------------------------------- Computed --------------------------------------------------
  const activeSessions = computed<Session[]>(() => {
    const workspaceId = activeWorkspaceId.value;
    if (!workspaceId) {
      return [];
    }
    return allSessions.value.filter((session) => session.workspaceId === workspaceId && !session.archived);
  });

  const archivedSessions = computed<Session[]>(() => {
    const workspaceId = activeWorkspaceId.value;
    if (!workspaceId) {
      return [];
    }
    return allSessions.value.filter((session) => session.workspaceId === workspaceId && session.archived);
  });

  const favoriteWorkspaces = computed<Workspace[]>(() =>
    workspaces.value
      .filter((workspace) => workspace.isFavorite && !workspace.archived)
      .sort((left, right) => {
        const leftOrder = left.favoriteOrder ?? Number.MAX_SAFE_INTEGER;
        const rightOrder = right.favoriteOrder ?? Number.MAX_SAFE_INTEGER;
        if (leftOrder !== rightOrder) {
          return leftOrder - rightOrder;
        }
        return left.name.localeCompare(right.name);
      })
  );

  const activeBusySessions = computed<Session[]>(() =>
    allSessions.value
      .filter((session) => !session.archived && session.busy)
      .sort(
        (leftSession, rightSession) =>
          new Date(rightSession.updatedAt).getTime() - new Date(leftSession.updatedAt).getTime()
      )
  );

  // -------------------------------------------------- Methods --------------------------------------------------
  const fetchAll = async (): Promise<void> => {
    if (workspacesInitPromise) {
      return workspacesInitPromise;
    }
    workspacesInitPromise = (async () => {
      bIsLoading.value = true;
      try {
        const response = await withUnreachableRetry(() => workspaceApi.listAll());
        workspaces.value = response.data ?? [];
        workspacesInitialized = true;
        bWorkspacesLoadFailed.value = false;
      } catch (error) {
        console.error('Failed to fetch workspaces:', error);
        if (!workspacesInitialized) {
          bWorkspacesLoadFailed.value = true;
        }
      } finally {
        bIsLoading.value = false;
      }
    })().finally(() => {
      workspacesInitPromise = null;
    });
    return workspacesInitPromise;
  };

  /** Load workspaces once (sidebar favorites, home, etc.). Safe to call from multiple mounts. */
  async function ensureWorkspacesInitialized(): Promise<void> {
    if (workspacesInitialized) {
      return;
    }
    await fetchAll();
  }

  function upsertSession(next: Session): void {
    const sessionIndex = allSessions.value.findIndex((session) => session.id === next.id);
    const previousSession = sessionIndex === -1 ? null : allSessions.value[sessionIndex];
    const merged: Session = {
      ...(previousSession ?? {}),
      ...next
    };
    if (sessionIndex === -1) {
      allSessions.value = [merged, ...allSessions.value];
    } else {
      const updated = [...allSessions.value];
      updated[sessionIndex] = merged;
      allSessions.value = updated;
    }
    if (merged.unread && isViewingSession(merged.id)) {
      void markSessionRead(merged.id);
    } else if (!merged.unread) {
      useNotificationsStore().markReadForTargets([merged.id]);
    }
  }

  function removeSession(sessionId: string): void {
    allSessions.value = allSessions.value.filter((session) => session.id !== sessionId);
    forgetLocalStateForId(sessionId);
  }

  function setSessionUnread(sessionId: string, unread: boolean): void {
    allSessions.value = allSessions.value.map((session) =>
      session.id === sessionId ? { ...session, unread } : session
    );
  }

  async function markSessionRead(sessionId: string): Promise<void> {
    const current = allSessions.value.find((session) => session.id === sessionId);
    if (current?.unread !== true) {
      return;
    }
    setSessionUnread(sessionId, false);
    useNotificationsStore().markReadForTargets([sessionId]);
    try {
      await sessionsApi.markRead(sessionId);
    } catch {
      // list snapshot / upsert will correct if the persist failed
    }
  }

  function setSessionBusy(
    sessionId: string,
    busy: boolean,
    busySubagents?: Session['busySubagents']
  ): void {
    const previous = allSessions.value.find((session) => session.id === sessionId);
    allSessions.value = allSessions.value.map((session) =>
      session.id === sessionId
        ? {
            ...session,
            busy,
            busySubagents: busy ? (busySubagents ?? session.busySubagents ?? null) : null,
          }
        : session
    );
    // If this device is viewing the chat (e.g. files tab, no chat WS), persist
    // read so the server's "finished unread" write does not stick on other devices.
    if (previous?.busy && !busy && isViewingSession(sessionId)) {
      void markSessionRead(sessionId);
    }
    if (previous?.busy && !busy && !isViewingSession(sessionId)) {
      notifySessionFinished(previous);
    }
  }

  // ---------------- Notification bell (live transitions only, never snapshots) ----------------
  function workspaceName(workspaceId: string): string {
    return workspaces.value.find((workspace) => workspace.id === workspaceId)?.name ?? '';
  }

  function notifySessionFinished(session: Session): void {
    // Orchestrator step chats are covered by the plan's own notifications.
    if (useOrchestratorsStore().isStepSession(session)) {
      return;
    }
    useNotificationsStore().push({
      kind: 'session-finished',
      title: session.name,
      body: workspaceName(session.workspaceId),
      href: `/workspace/${session.workspaceId}/session/${session.id}`,
      targetId: session.id
    });
  }

  /** A list snapshot may carry reads done elsewhere (other device, while disconnected). */
  function syncReadSessionsToNotifications(sessions: Session[]): void {
    useNotificationsStore().markReadForTargets(sessions.filter((session) => !session.unread).map((session) => session.id));
  }

  /** Compare an `orchestrator-upsert` against the state before it was applied. */
  function notifyOrchestratorChanges(previous: Orchestrator | null, next: Orchestrator): void {
    if (!previous) {
      return;
    }
    const notifications = useNotificationsStore();
    const title = next.name;
    const body = workspaceName(next.workspaceId);
    const href = `/workspace/${next.workspaceId}/orchestrator/${next.id}`;
    const targetId = next.id;
    if (next.runStatus !== undefined && next.runStatus !== previous.runStatus) {
      if (next.runStatus === 'completed') {
        notifications.push({ kind: 'orchestrator-finished', title, body, href, targetId });
      } else if (next.runStatus === 'failed') {
        notifications.push({ kind: 'orchestrator-failed', title, body, href, targetId });
      }
    }
    if (next.subtasksJson === undefined || next.subtasksJson === previous.subtasksJson) {
      return;
    }
    const previousSteps = subtasksFromStoredJson(previous.subtasksJson);
    subtasksFromStoredJson(next.subtasksJson).forEach((step, index) => {
      if (step.waitingQuestion && !previousSteps[index]?.waitingQuestion) {
        notifications.push({
          kind: 'orchestrator-needs-input',
          title,
          body: truncateText(step.waitingQuestion, NOTIFICATION_QUESTION_MAX_LENGTH),
          href,
          targetId: orchestratorInputTargetId(next.id, index)
        });
      }
    });
  }

  function notifyAutomationFinished(message: AutomationRunFinishedMessage): void {
    if (message.status !== 'failed') {
      return;
    }
    useNotificationsStore().push({
      kind: 'automation-failed',
      title: message.automationName,
      body: message.error || 'Run failed',
      href: '/automations'
    });
  }

  const fetchAllSessions = async (): Promise<void> => {
    // The loading flag drives the sidebar skeleton: only the first load may
    // replace the list — a reconnect/refresh revalidates behind the data.
    if (!sessionsInitialized) {
      bSessionsLoading.value = true;
    }
    // Live events that land while the request is in flight are newer than its
    // result; replay them on top so the list cannot jump back.
    const journal: { events: SessionListEvent[] | null } = { events: [] };
    pendingListJournals.add(journal);
    try {
      const orchestratorsRequest = orchestratorApi.listAll().catch(() => null);
      const response = await withUnreachableRetry(() => sessionsApi.listAll());
      if (journal.events) {
        allSessions.value = journal.events.reduce(applySessionListEvent, response.data ?? []);
        syncReadSessionsToNotifications(allSessions.value);
      }
      const orchestratorsResponse = await orchestratorsRequest;
      if (orchestratorsResponse?.data) {
        useOrchestratorsStore().applySummaries(orchestratorsResponse.data);
      }
      bSessionsLoadFailed.value = false;
    } catch (error) {
      console.error('Failed to fetch sessions:', error);
      if (!sessionsInitialized) {
        bSessionsLoadFailed.value = true;
      }
    } finally {
      pendingListJournals.delete(journal);
      bSessionsLoading.value = false;
    }
  };

  function connectSessionSocket(): void {
    if (sessionSocket) {
      return;
    }
    sessionSocket = createManagedSocket({
      url: buildSessionsWsUrl(),
      onMessage: (data) => {
        try {
          const messagePayload = JSON.parse(data) as
            | { type: 'global-snapshot'; sessions: Session[]; orchestrators?: OrchestratorSummary[] }
            | { type: 'session-upsert'; session: Session }
            | { type: 'session-deleted'; id: string; workspaceId?: string }
            | { type: 'busy-changed'; id: string; busy: boolean; busySubagents?: Session['busySubagents'] }
            | { type: 'orchestrator-upsert'; orchestrator: Orchestrator }
            | { type: 'session-spec-status'; status: SessionSpecStatus }
            | AutomationRunFinishedMessage
            | { type: 'refresh' }
            | { type: 'server-shutdown' }
            | { type: 'ping' };

          if (messagePayload.type === 'global-snapshot') {
            // Fresher than any list request already in flight: drop their results.
            for (const journal of pendingListJournals) {
              journal.events = null;
            }
            allSessions.value = messagePayload.sessions ?? [];
            syncReadSessionsToNotifications(allSessions.value);
            if (messagePayload.orchestrators) {
              useOrchestratorsStore().applySummaries(messagePayload.orchestrators);
            }
            bSessionsLoadFailed.value = false;
            sessionsInitialized = true;
          } else if (messagePayload.type === 'session-upsert') {
            if (messagePayload.session) {
              journalSessionEvent({ type: 'upsert', session: messagePayload.session });
              upsertSession(messagePayload.session);
            }
          } else if (messagePayload.type === 'session-deleted') {
            if (messagePayload.id) {
              journalSessionEvent({ type: 'deleted', id: messagePayload.id });
              removeSession(messagePayload.id);
            }
          } else if (messagePayload.type === 'busy-changed') {
            journalSessionEvent({
              type: 'busy',
              id: messagePayload.id,
              busy: messagePayload.busy,
              busySubagents: messagePayload.busySubagents
            });
            setSessionBusy(messagePayload.id, messagePayload.busy, messagePayload.busySubagents);
          } else if (messagePayload.type === 'orchestrator-upsert') {
            if (messagePayload.orchestrator) {
              const orchestratorsStore = useOrchestratorsStore();
              const previous = orchestratorsStore.byId(messagePayload.orchestrator.id);
              orchestratorsStore.upsertOrchestrator(messagePayload.orchestrator);
              notifyOrchestratorChanges(previous, messagePayload.orchestrator);
            }
          } else if (messagePayload.type === 'session-spec-status') {
            if (messagePayload.status) {
              useSessionSpecsStore().applyStatus(messagePayload.status);
            }
          } else if (messagePayload.type === 'automation-run-finished') {
            notifyAutomationFinished(messagePayload);
          } else if (messagePayload.type === 'refresh') {
            void fetchAllSessions();
          } else if (messagePayload.type === 'server-shutdown') {
            // Managed socket reconnects with backoff; nothing else to do here.
          }
        } catch {
          // ignore malformed frames
        }
      }
    });
  }

  async function ensureSessionsInitialized(): Promise<void> {
    if (sessionsInitialized) {
      return;
    }
    if (sessionsInitPromise) {
      await sessionsInitPromise;
      return;
    }
    sessionsInitPromise = (async () => {
      await fetchAllSessions();
      connectSessionSocket();
      if (!bSessionsLoadFailed.value) {
        sessionsInitialized = true;
      }
    })().finally(() => {
      sessionsInitPromise = null;
    });
    await sessionsInitPromise;
  }

  /** Refetch lists after the API comes back; does not wipe previous data on failure. */
  async function reloadAfterReconnect(): Promise<void> {
    await Promise.all([fetchAll(), fetchAllSessions()]);
    // A reconnect can land while the original startup request is still in
    // flight; joining that doomed promise would leave the failed flags set.
    if (bWorkspacesLoadFailed.value || bSessionsLoadFailed.value) {
      await Promise.all([
        bWorkspacesLoadFailed.value ? fetchAll() : Promise.resolve(),
        bSessionsLoadFailed.value ? fetchAllSessions() : Promise.resolve()
      ]);
    }
    connectSessionSocket();
    if (!bSessionsLoadFailed.value) {
      sessionsInitialized = true;
    }
  }

  function reloadIfLoadFailed(): Promise<void> {
    if (
      workspacesInitialized &&
      !bWorkspacesLoadFailed.value &&
      sessionsInitialized &&
      !bSessionsLoadFailed.value
    ) {
      return Promise.resolve();
    }
    return reloadAfterReconnect();
  }

  const setActiveWorkspace = async (workspaceId: string | null): Promise<void> => {
    activeWorkspaceId.value = workspaceId;
    await ensureSessionsInitialized();
  };

  const createWorkspace = async (payload: CreateWorkspacePayload): Promise<Workspace> => {
    const response = await workspaceApi.create(payload);
    workspaces.value.push(response.data);
    return response.data;
  };

  const updateWorkspace = async (id: string, payload: UpdateWorkspacePayload): Promise<void> => {
    const response = await workspaceApi.update(id, payload);
    const index = workspaces.value.findIndex((workspace) => workspace.id === id);
    if (index !== -1) {
      workspaces.value[index] = response.data;
    }
  };

  const toggleFavorite = async (id: string): Promise<void> => {
    const workspace = workspaces.value.find((item) => item.id === id);
    if (!workspace || workspace.archived) {
      return;
    }
    await updateWorkspace(id, { isFavorite: !workspace.isFavorite });
  };

  const archiveWorkspace = async (id: string, archived: boolean): Promise<void> => {
    const response = await workspaceApi.archive(id, archived);
    const index = workspaces.value.findIndex((workspace) => workspace.id === id);
    if (index !== -1) {
      workspaces.value[index] = response.data;
    }
  };

  const deleteWorkspace = async (id: string): Promise<void> => {
    await workspaceApi.remove(id);
    workspaces.value = workspaces.value.filter((workspace) => workspace.id !== id);
  };

  /**
   * Sign-in: a sessions socket opened before the cookie existed was rejected (4001) and stopped
   * reconnecting. Re-arm it so live session events flow without a page reload; the server sends
   * a fresh snapshot on open.
   */
  function reconnectSessionSocket(): void {
    if (!sessionSocket || sessionSocket.bConnected) {
      return;
    }
    sessionSocket.reset();
    sessionSocket.connect();
  }

  /** Logout: drop all user data and the sessions socket so the next login starts fresh and reconnects. */
  function reset(): void {
    for (const timer of listCacheTimers.values()) {
      clearTimeout(timer);
    }
    listCacheTimers.clear();
    sessionSocket?.close();
    sessionSocket = null;
    workspaces.value = [];
    bIsLoading.value = false;
    bWorkspacesLoadFailed.value = false;
    activeWorkspaceId.value = null;
    allSessions.value = [];
    bSessionsLoading.value = false;
    bSessionsLoadFailed.value = false;
    sessionsInitialized = false;
    workspacesInitialized = false;
    workspacesInitPromise = null;
    sessionsInitPromise = null;
    for (const journal of pendingListJournals) {
      journal.events = null;
    }
    pendingListJournals.clear();
  }

  const reorderWorkspaces = async (ids: string[]): Promise<void> => {
    await workspaceApi.reorder(ids);
    const byId = new Map(workspaces.value.map((workspace) => [workspace.id, workspace]));
    workspaces.value = ids.map((id) => byId.get(id)).filter(Boolean) as Workspace[];
  };

  // -------------------------------------------------- Export --------------------------------------------------
  return {
    // data
    workspaces,
    bIsLoading,
    bWorkspacesLoadFailed,
    activeWorkspaceId,
    allSessions,
    activeSessions,
    archivedSessions,
    favoriteWorkspaces,
    activeBusySessions,
    bSessionsLoading,
    bSessionsLoadFailed,
    // methods
    fetchAll,
    ensureWorkspacesInitialized,
    setActiveWorkspace,
    fetchAllSessions,
    ensureSessionsInitialized,
    reloadAfterReconnect,
    reloadIfLoadFailed,
    reconnectSessionSocket,
    markSessionRead,
    upsertSession,
    removeSession,
    createWorkspace,
    updateWorkspace,
    toggleFavorite,
    archiveWorkspace,
    deleteWorkspace,
    reorderWorkspaces,
    reset
  };
});
