export function scrollToElement(
  element: Element | null | undefined,
  block: ScrollLogicalPosition = "start",
): void {
  element?.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
    block,
  });
}
