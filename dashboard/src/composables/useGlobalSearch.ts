// node_modules
import { ref, type Ref } from 'vue';
import { isCancel } from 'axios';

// classes
import { searchApi } from '@/classes/api';
import { notifyApiError } from '@/lib/notifyApiError';

// utils
import {
  emptySearchResults,
  groupSearchResponse,
  type SearchResultsGrouped
} from '@/utils/globalSearch';

const SEARCH_DEBOUNCE_MS = 200;
const SEARCH_ERROR_MESSAGE = 'Failed to perform search. Please try again.';

/**
 * Global search request state: debounced query, cancellation of the superseded request and a
 * stale-response guard so only the latest query can update the results.
 * - `scheduleSearch()` is meant to run on every query change; an empty query clears at once.
 * - A failed search keeps the results already shown; the inline `errorMessage` is only set when
 *   `hasVisibleResults()` says there is nothing to show.
 * - `cancelPendingSearch()` must be called when the owner goes away.
 */
export function useGlobalSearch(hasVisibleResults: () => boolean): {
  searchQuery: Ref<string>;
  searchResults: Ref<SearchResultsGrouped>;
  bLoading: Ref<boolean>;
  errorMessage: Ref<string | null>;
  scheduleSearch: () => void;
  cancelPendingSearch: () => void;
} {
  const searchQuery = ref('');
  const searchResults = ref<SearchResultsGrouped>(emptySearchResults());
  const bLoading = ref(false);
  const errorMessage = ref<string | null>(null);

  // Non-reactive search request bookkeeping (debounce, cancellation, stale-response guard).
  let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  let searchAbortController: AbortController | null = null;
  let searchRequestCounter = 0;

  async function performSearch(): Promise<void> {
    if (!searchQuery.value.trim()) {
      searchResults.value = emptySearchResults();
      return;
    }

    searchAbortController?.abort();
    const controller = new AbortController();
    searchAbortController = controller;
    const requestId = ++searchRequestCounter;

    bLoading.value = true;
    errorMessage.value = null;

    try {
      const query = searchQuery.value.trim();

      const data = await searchApi.query(query, controller.signal);
      if (requestId !== searchRequestCounter) {
        return;
      }

      searchResults.value = groupSearchResponse(query, data);
    } catch (error) {
      if (requestId !== searchRequestCounter || isCancel(error)) {
        return;
      }
      console.error('Search failed:', error);
      // Keep the results already shown; only fall back to the inline error when there is nothing to show.
      notifyApiError(error, SEARCH_ERROR_MESSAGE);
      if (!hasVisibleResults()) {
        errorMessage.value = SEARCH_ERROR_MESSAGE;
      }
    } finally {
      if (requestId === searchRequestCounter) {
        bLoading.value = false;
        searchAbortController = null;
      }
    }
  }

  function cancelPendingSearch(): void {
    if (searchDebounceTimer !== null) {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = null;
    }
    searchAbortController?.abort();
    searchAbortController = null;
    searchRequestCounter++;
    bLoading.value = false;
  }

  function scheduleSearch(): void {
    cancelPendingSearch();
    if (!searchQuery.value.trim()) {
      void performSearch();
      return;
    }
    searchDebounceTimer = setTimeout(() => {
      searchDebounceTimer = null;
      void performSearch();
    }, SEARCH_DEBOUNCE_MS);
  }

  return {
    searchQuery,
    searchResults,
    bLoading,
    errorMessage,
    scheduleSearch,
    cancelPendingSearch
  };
}
