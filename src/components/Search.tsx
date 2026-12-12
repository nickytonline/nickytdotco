import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Loader2, Search as SearchIcon, X } from "lucide-react";
import { searchSite, type SearchResult } from "../lib/search/searchSite";
import {
  SEARCH_ARIA_KEYSHORTCUTS,
  SEARCH_DEBOUNCE_MS,
  SEARCH_MAX_QUERY_CHARS,
  SEARCH_MIN_QUERY_CHARS,
} from "../lib/search/constants";
import { getSearchDialogLayout } from "../lib/search/searchDialogLayout";
import { registerSearchSiteTool } from "../lib/webmcp/searchSiteTool";
import { registerSiteTools } from "../lib/webmcp/siteTools";
import { isNumber, isObject } from "../utils/type-guards";

const SEARCH_PLACEHOLDER = "Posts, talks, streams…";
const SUGGESTED_QUERIES = ["MCP", "AI agents", "Open source", "TypeScript"];

type SearchErrorKind = "rate-limit" | "unavailable";

const SEARCH_ERROR_MESSAGE: Record<SearchErrorKind, string> = {
  "rate-limit": "Too many searches. Wait a moment and try again.",
  unavailable: "Search is temporarily unavailable. Try again.",
};

const SEARCH_ERROR_STATUS: Record<SearchErrorKind, string> = {
  "rate-limit": "Too many searches",
  unavailable: "Search is temporarily unavailable",
};

const Search = () => {
  const searchId = useId().replaceAll(":", "");
  const resultsListId = `${searchId}-results`;
  const optionId = (index: number) => `${searchId}-result-${index}`;
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<SearchErrorKind | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const closeSearch = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsSearching(false);
    setSelectedIndex(-1);
    setIsOpen(false);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "/" && !isOpen) {
        if (
          document.activeElement?.tagName === "INPUT" ||
          document.activeElement?.tagName === "TEXTAREA"
        ) {
          return;
        }

        e.preventDefault();
        setIsOpen(true);
      } else if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setIsOpen(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    const handleNavigation = () => {
      closeSearch();
    };

    document.addEventListener("astro:before-preparation", handleNavigation);

    return () => {
      document.removeEventListener(
        "astro:before-preparation",
        handleNavigation
      );
    };
  }, [closeSearch]);

  useEffect(() => {
    if (isOpen) {
      dialogRef.current?.showModal();
      inputRef.current?.focus();
      document.body.style.overflow = "hidden";
    } else {
      dialogRef.current?.close();
      document.body.style.overflow = "";
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    const syncToVisualViewport = () => {
      const viewport = window.visualViewport;

      const layout = getSearchDialogLayout({
        visualHeight: viewport?.height ?? window.innerHeight,
        offsetTop: viewport?.offsetTop ?? 0,
        layoutHeight: window.innerHeight,
      });

      // Keep the input in place as the results change. Let short dialogs
      // fit their content and cap long lists above the software keyboard.
      const extraSpace = layout.maxHeight - layout.height;
      dialog.style.top = `${layout.top + Math.min(64, extraSpace / 2)}px`;
      dialog.style.maxHeight = `${layout.height}px`;
      setKeyboardOpen((prev) =>
        prev === layout.keyboardOpen ? prev : layout.keyboardOpen
      );
    };

    syncToVisualViewport();
    window.visualViewport?.addEventListener("resize", syncToVisualViewport);
    window.visualViewport?.addEventListener("scroll", syncToVisualViewport);
    window.addEventListener("resize", syncToVisualViewport);

    return () => {
      window.visualViewport?.removeEventListener(
        "resize",
        syncToVisualViewport
      );
      window.visualViewport?.removeEventListener(
        "scroll",
        syncToVisualViewport
      );
      window.removeEventListener("resize", syncToVisualViewport);
      dialog.style.top = "";
      dialog.style.maxHeight = "";
      setKeyboardOpen(false);
    };
  }, [isOpen]);

  useEffect(() => {
    if (selectedIndex >= 0 && resultsRef.current) {
      const selectedElement = resultsRef.current.children.item(selectedIndex);

      if (selectedElement) {
        selectedElement.scrollIntoView({ block: "nearest" });
      }
    }
  }, [selectedIndex]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) {
      closeSearch();
    }
  };

  const openSelectedResult = () => {
    const selected = results[selectedIndex];

    if (selected) {
      window.location.href = selected.url;
    }
  };

  const performSearch = useCallback(async (rawQuery: string) => {
    const trimmed = rawQuery.trim();

    if (trimmed.length < SEARCH_MIN_QUERY_CHARS) {
      setResults([]);
      setSubmittedQuery("");
      setSearchError(null);
      setSelectedIndex(-1);

      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsSearching(true);
    setSearchError(null);
    setSubmittedQuery(trimmed);
    setResults([]);
    setSelectedIndex(-1);

    try {
      const response = await searchSite(trimmed, undefined, controller.signal);
      setResults(response.results);
      setSelectedIndex(response.results.length > 0 ? 0 : -1);
    } catch (error) {
      if (
        (error instanceof DOMException && error.name === "AbortError") ||
        (error instanceof Error && error.name === "AbortError")
      ) {
        return;
      }

      console.error("Search failed", error);
      setResults([]);
      setSelectedIndex(-1);

      const status = isObject(error)
        ? Object.entries(error).find(([key]) => key === "status")?.[1]
        : undefined;

      const statusCode = isNumber(status) ? status : undefined;
      setSearchError(statusCode === 429 ? "rate-limit" : "unavailable");
    } finally {
      if (!controller.signal.aborted) {
        setIsSearching(false);
      }
    }
  }, []);

  useEffect(() => {
    const registration = new AbortController();

    void registerSearchSiteTool({ signal: registration.signal }).catch(
      (error) => {
        console.error("WebMCP search tool registration failed", error);
      }
    );

    void registerSiteTools({ signal: registration.signal }).catch((error) => {
      console.error("WebMCP site tools registration failed", error);
    });

    return () => {
      registration.abort();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const trimmed = query.trim();

    if (trimmed.length < SEARCH_MIN_QUERY_CHARS) {
      return;
    }

    if (trimmed === submittedQuery) {
      return;
    }

    const debounce = setTimeout(() => {
      void performSearch(trimmed);
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(debounce);
    };
  }, [isOpen, query, submittedQuery, performSearch]);

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextQuery = e.target.value;
    setQuery(nextQuery);

    if (nextQuery.trim().length >= SEARCH_MIN_QUERY_CHARS) {
      return;
    }

    abortRef.current?.abort();
    abortRef.current = null;
    setResults([]);
    setSubmittedQuery("");
    setSearchError(null);
    setSelectedIndex(-1);
    setIsSearching(false);
  };

  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const normalizedInput = query.trim();

    if (
      selectedIndex >= 0 &&
      results.length > 0 &&
      !isSearching &&
      normalizedInput === submittedQuery
    ) {
      openSelectedResult();

      return;
    }

    void performSearch(query);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      // type="search" would otherwise consume the first Escape to clear the
      // field, leaving the dialog open until a second Escape.
      e.preventDefault();
      closeSearch();

      return;
    }

    if (
      results.length === 0 ||
      isSearching ||
      query.trim() !== submittedQuery
    ) {
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < results.length - 1 ? prev + 1 : prev));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : prev));
    }
  };

  const trimmedQuery = query.trim();
  const hasTypedEnough = trimmedQuery.length >= SEARCH_MIN_QUERY_CHARS;

  const isPendingSearch =
    hasTypedEnough && trimmedQuery !== submittedQuery && !isSearching;

  const showSearching = hasTypedEnough && (isSearching || isPendingSearch);
  // Drop stale hits as soon as Searching… is shown for a new query.
  const showResults = results.length > 0 && hasTypedEnough && !showSearching;

  const activeOptionId =
    showResults && selectedIndex >= 0 ? optionId(selectedIndex) : undefined;

  const resultCountLabel =
    results.length === 1 ? "1 result found" : `${results.length} results found`;

  const paneStatus = searchError
    ? SEARCH_ERROR_STATUS[searchError]
    : showSearching
      ? "Searching…"
      : showResults
        ? resultCountLabel
        : hasTypedEnough &&
            trimmedQuery === submittedQuery &&
            results.length === 0
          ? "No results"
          : "\u00a0";

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="header-action win-menu-command"
        aria-label="Search site"
        aria-keyshortcuts={SEARCH_ARIA_KEYSHORTCUTS}
      >
        <SearchIcon strokeWidth={3} />
        <span className="win-menu-label" aria-hidden="true">
          Search
        </span>
        <span className="sr-only">Search</span>
      </button>

      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions */}
      <dialog
        ref={dialogRef}
        onClose={closeSearch}
        onClick={handleBackdropClick}
        aria-labelledby="search-dialog-title"
        className="search-dialog fixed left-1/2 top-3 bottom-auto m-0 h-fit max-h-[calc(100dvh-1.5rem)] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 open:flex open:flex-col overflow-hidden rounded-sm border-2 border-foreground bg-background p-0 text-foreground outline-none backdrop:bg-foreground/60 backdrop:backdrop-blur-sm"
      >
        <div className="shrink-0 px-4 pt-2 pb-4 sm:px-6 sm:pt-3 sm:pb-5">
          <div className="mb-2 flex items-center gap-3 sm:gap-4">
            <h2
              id="search-dialog-title"
              className="text-2xl leading-tight sm:text-3xl windows95:text-xl"
            >
              Search the site
            </h2>
            <span
              aria-hidden="true"
              className="h-2.5 flex-1 -skew-x-18 bg-(image:--spectrum) windows95:bg-none"
            />
            <button
              type="button"
              aria-label="Close search"
              onClick={closeSearch}
              className="-mr-2 inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xs text-foreground hover:bg-brand-soft focus-visible:bg-brand-soft"
            >
              <kbd
                aria-hidden="true"
                className="hidden text-sm font-medium text-muted-foreground sm:inline"
              >
                Esc
              </kbd>
              <X aria-hidden="true" className="size-5" strokeWidth={2.5} />
            </button>
          </div>
          <form className="relative" onSubmit={handleSubmit}>
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-brand"
            />
            <input
              ref={inputRef}
              type="search"
              name="q"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={showResults}
              aria-controls={showResults ? resultsListId : undefined}
              aria-activedescendant={activeOptionId}
              maxLength={SEARCH_MAX_QUERY_CHARS}
              autoComplete="off"
              aria-label="Search posts, talks, and streams"
              placeholder={SEARCH_PLACEHOLDER}
              className="w-full rounded-xs border border-foreground bg-card py-2.5 pr-3 pl-10 text-base text-foreground placeholder:text-muted-foreground sm:text-lg"
              value={query}
              onChange={handleQueryChange}
              onKeyDown={handleInputKeyDown}
            />
            <button type="submit" className="sr-only" tabIndex={-1}>
              Search
            </button>
          </form>
        </div>

        <div
          className={`min-h-0 overflow-y-auto overscroll-contain border-t border-border wrap-anywhere ${keyboardOpen ? "pb-8" : ""}`}
          aria-busy={showSearching}
        >
          <div
            className={
              showResults || showSearching
                ? "flex items-center gap-2 px-4 py-3 text-sm font-medium text-muted-foreground sm:px-6"
                : "sr-only"
            }
          >
            {showSearching && (
              <Loader2
                aria-hidden="true"
                className="size-4 motion-safe:animate-spin"
              />
            )}
            <span
              aria-live="polite"
              aria-atomic="true"
              aria-hidden={searchError ? true : undefined}
            >
              {paneStatus}
            </span>
            {showResults && (
              <span
                aria-hidden="true"
                className="ml-auto hidden items-center gap-1.5 sm:flex"
              >
                <kbd>↑</kbd>
                <kbd>↓</kbd> Navigate <kbd className="ml-2">Enter</kbd> Open
              </span>
            )}
          </div>

          <div
            role="alert"
            className={
              searchError ? "px-4 py-5 text-destructive sm:px-6" : "sr-only"
            }
          >
            {searchError && SEARCH_ERROR_MESSAGE[searchError]}
          </div>

          {showResults && (
            /* Native options cannot host result links while the combobox
               keeps focus via aria-activedescendant. */
            /* eslint-disable jsx-a11y/prefer-tag-over-role -- combobox listbox */
            <div
              ref={resultsRef}
              id={resultsListId}
              role="listbox"
              aria-label="Search results"
              className="border-t border-border divide-y divide-border"
            >
              {results.map((result, index) => (
                <a
                  key={result.url}
                  id={optionId(index)}
                  href={result.url}
                  role="option"
                  aria-selected={index === selectedIndex}
                  tabIndex={-1}
                  aria-label={`${result.title} (${result.type})`}
                  onMouseMove={() => setSelectedIndex(index)}
                  className="group block border-l-4 border-l-transparent py-3 pr-4 pl-3 text-foreground aria-selected:border-l-brand aria-selected:bg-brand-soft sm:py-4 sm:pr-6 sm:pl-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-base leading-snug font-bold group-aria-selected:text-brand-soft-foreground sm:text-lg">
                      {result.title}
                    </h3>
                    <span className="shrink-0 font-heading text-sm font-extrabold tracking-wider text-brand uppercase">
                      {result.type}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm leading-snug text-muted-foreground">
                    {result.excerpt}
                  </p>
                </a>
              ))}
            </div>
            /* eslint-enable jsx-a11y/prefer-tag-over-role */
          )}

          {!showResults && !showSearching && !searchError && (
            <div className="space-y-3 px-4 py-4 text-sm text-muted-foreground sm:px-6">
              {hasTypedEnough ? (
                <p>
                  No results found for “
                  <strong className="text-foreground">{trimmedQuery}</strong>”.
                  Try a different term.
                </p>
              ) : trimmedQuery ? (
                <p>Type one more character to search.</p>
              ) : null}
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                <span className="sr-only mr-1 font-medium sm:not-sr-only">
                  Try
                </span>
                {SUGGESTED_QUERIES.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setQuery(term);
                      inputRef.current?.focus();
                      void performSearch(term);
                    }}
                    className="inline-flex min-h-11 items-center justify-center rounded-xs border border-foreground px-2 font-heading text-base font-extrabold text-foreground hover:border-brand hover:bg-brand-soft focus-visible:bg-brand-soft sm:min-h-9 sm:px-2.5"
                  >
                    <span
                      aria-hidden="true"
                      className="mr-1 text-brand windows95:hidden"
                    >
                      #
                    </span>
                    {term}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
};

export default Search;
