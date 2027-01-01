// node_modules
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';

// types
import type { SearchResponse } from '@/@types/index';

const { queryMock } = vi.hoisted(() => ({ queryMock: vi.fn() }));

vi.mock('@/classes/api', () => ({
  searchApi: { query: queryMock },
  isGloballyToasted: () => false
}));

// composables
import { useGlobalSearch } from './useGlobalSearch';

function response(name: string): SearchResponse {
  return {
    workspaces: [{ id: `ws-${name}`, name, type: 'workspace' }],
    sessions: [],
    orchestrators: [],
    roleTemplates: [],
    automations: []
  };
}

/** Resolvable promise so tests control when the request settles. */
function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function setup(bHasVisibleResults = false): ReturnType<typeof useGlobalSearch> {
  return useGlobalSearch(() => bHasVisibleResults);
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.useFakeTimers();
  queryMock.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useGlobalSearch', () => {
  it('debounces and sends the trimmed query', async () => {
    queryMock.mockResolvedValue(response('abc'));
    const search = setup();

    search.searchQuery.value = ' ab';
    search.scheduleSearch();
    await vi.advanceTimersByTimeAsync(100);
    search.searchQuery.value = ' abc ';
    search.scheduleSearch();
    await vi.advanceTimersByTimeAsync(199);
    expect(queryMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(queryMock).toHaveBeenCalledTimes(1);
    expect(queryMock.mock.calls[0]?.[0]).toBe('abc');
    expect(search.searchResults.value.workspaces.map((item) => item.name)).toEqual(['abc']);
    expect(search.bLoading.value).toBe(false);
  });

  it('clears results immediately for an empty query without a request', async () => {
    queryMock.mockResolvedValue(response('abc'));
    const search = setup();
    search.searchQuery.value = 'abc';
    search.scheduleSearch();
    await vi.advanceTimersByTimeAsync(200);
    expect(search.searchResults.value.workspaces).toHaveLength(1);

    search.searchQuery.value = '  ';
    search.scheduleSearch();
    expect(search.searchResults.value.workspaces).toEqual([]);
    expect(queryMock).toHaveBeenCalledTimes(1);
  });

  it('aborts the superseded request and ignores its late response', async () => {
    const slow = deferred<SearchResponse>();
    queryMock.mockImplementationOnce(() => slow.promise).mockResolvedValueOnce(response('new'));
    const search = setup();

    search.searchQuery.value = 'ab';
    search.scheduleSearch();
    await vi.advanceTimersByTimeAsync(200);
    const firstSignal = queryMock.mock.calls[0]?.[1] as AbortSignal;
    expect(search.bLoading.value).toBe(true);

    search.searchQuery.value = 'abc';
    search.scheduleSearch();
    expect(firstSignal.aborted).toBe(true);
    expect(search.bLoading.value).toBe(false);
    await vi.advanceTimersByTimeAsync(200);

    slow.resolve(response('stale'));
    await vi.advanceTimersByTimeAsync(0);
    expect(search.searchResults.value.workspaces.map((item) => item.name)).toEqual(['new']);
    expect(search.bLoading.value).toBe(false);
  });

  it('sets the inline error only when nothing is shown', async () => {
    queryMock.mockRejectedValue(new Error('boom'));

    const empty = setup(false);
    empty.searchQuery.value = 'x';
    empty.scheduleSearch();
    await vi.advanceTimersByTimeAsync(200);
    expect(empty.errorMessage.value).toBe('Failed to perform search. Please try again.');
    expect(empty.bLoading.value).toBe(false);

    const withResults = setup(true);
    withResults.searchQuery.value = 'x';
    withResults.scheduleSearch();
    await vi.advanceTimersByTimeAsync(200);
    expect(withResults.errorMessage.value).toBeNull();
  });

  it('cancelPendingSearch drops the debounced request', async () => {
    const search = setup();
    search.searchQuery.value = 'abc';
    search.scheduleSearch();
    search.cancelPendingSearch();
    await vi.advanceTimersByTimeAsync(500);
    expect(queryMock).not.toHaveBeenCalled();
  });
});
