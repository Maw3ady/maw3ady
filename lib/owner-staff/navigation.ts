// Older browsers get document navigation for the editor's entire lifetime.
// This makes native beforeunload cover history traversal without synthesizing,
// truncating or guessing the distance between history entries.
export function guardEditorNavigation(
  shouldWarn: () => boolean,
  confirmLeave: () => boolean,
  acceptedDeparture: () => void,
  ready: () => void,
): () => void {
  const navigation = (window as Window & { navigation?: EventTarget })
    .navigation;
  if (!navigation) {
    const documentUrl = performance.getEntriesByType("navigation")[0]?.name;
    const cleanUrl = (value: string) => {
      const url = new URL(value);
      url.searchParams.delete("__staff_document");
      return url;
    };
    const destination = cleanUrl(location.href);
    const committed = documentUrl ? cleanUrl(documentUrl) : null;
    if (
      committed &&
      (committed.origin !== destination.origin ||
        committed.pathname !== destination.pathname ||
        committed.search !== destination.search)
    ) {
      // Replacing the same URL can retain the prior SPA document's history
      // group. A different query forces a distinct document before editing.
      destination.searchParams.set("__staff_document", crypto.randomUUID());
      location.replace(destination.href);
      return () => {};
    }
    // Keep the harmless marker for this document's lifetime. Rewriting only
    // browser history would leave Next's router URL out of sync.
  }
  const click = (event: MouseEvent) => {
    const anchor =
      event.target instanceof Element
        ? event.target.closest<HTMLAnchorElement>("a[href]")
        : null;
    if (
      !anchor ||
      anchor.target === "_blank" ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const destination = new URL(anchor.href, location.href);
    if (
      destination.origin === location.origin &&
      destination.pathname === location.pathname &&
      destination.search === location.search
    )
      return;
    if (shouldWarn()) {
      if (!confirmLeave()) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      acceptedDeparture();
    }
    if (!navigation) {
      event.preventDefault();
      event.stopImmediatePropagation();
      location.assign(anchor.href);
    }
  };
  document.addEventListener("click", click, true);
  let release = () => {};
  if (navigation) {
    const navigate = (event: Event) => {
      if (
        (event as Event & { navigationType?: string }).navigationType ===
          "traverse" &&
        event.cancelable &&
        shouldWarn()
      ) {
        if (!confirmLeave()) event.preventDefault();
        else acceptedDeparture();
      }
    };
    navigation.addEventListener("navigate", navigate);
    release = () => navigation.removeEventListener("navigate", navigate);
  }
  ready();
  return () => {
    release();
    document.removeEventListener("click", click, true);
  };
}
