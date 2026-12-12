import type { WebMCP } from "@w3c/webmcp-polyfill";

export function isAbortError<ErrorValue>(error: ErrorValue): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

function hasNavigatorModelContext(
  nav: Navigator
): nav is Navigator & { readonly modelContext: WebMCP.ModelContext } {
  return "modelContext" in nav;
}

let modelContextPromise: Promise<WebMCP.ModelContext | undefined> | undefined;

/**
 * Resolves the page's WebMCP model context, installing the polyfill once when
 * neither native surface exists. Returns undefined outside the browser.
 */
export function getModelContext(): Promise<WebMCP.ModelContext | undefined> {
  if (typeof window === "undefined") {
    return Promise.resolve(undefined);
  }

  modelContextPromise ??= (async () => {
    // The polyfill guards `document.modelContext`, not `navigator.modelContext`.
    if (!("modelContext" in navigator) && !("modelContext" in document)) {
      const { installWebMCP } = await import("@w3c/webmcp-polyfill");
      installWebMCP();
    }

    return document.modelContext
      ? document.modelContext
      : hasNavigatorModelContext(navigator)
        ? navigator.modelContext
        : undefined;
  })();

  return modelContextPromise;
}
