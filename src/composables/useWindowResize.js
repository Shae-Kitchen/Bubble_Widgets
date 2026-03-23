import { onBeforeUnmount, onMounted, nextTick } from "vue";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";

/**
 * Composable to automatically resize window based on content
 * @param {Object} options - Resize options
 * @param {number} options.minWidth - Minimum window width
 * @param {number} options.minHeight - Minimum window height
 * @param {number} options.maxWidth - Maximum window width
 * @param {number} options.maxHeight - Maximum window height
 * @param {number} options.padding - Extra padding to add
 * @param {boolean} options.observeChanges - Auto-resize when DOM/content changes
 * @param {number} options.debounceMs - Debounce window resize calls when observing
 */
export function useWindowResize(options = {}) {
  const {
    minWidth = 0,
    minHeight = 50,
    maxWidth = 500,
    maxHeight = 600,
    padding = 0,
    observeChanges = false,
    debounceMs = 50,
  } = options;

  let resizeObserver = null;
  let mutationObserver = null;
  let debounceTimer = null;

  const resizeToContent = async () => {
    try {
      const currentWindow = getCurrentWebviewWindow();

      await nextTick(); // Wait for DOM to render

      // Get the content dimensions
      const body = document.body;
      const html = document.documentElement;

      const contentWidth = Math.max(
        body.scrollWidth,
        body.offsetWidth,
        html.clientWidth,
        html.scrollWidth,
        html.offsetWidth,
      );

      const contentHeight = Math.max(
        body.scrollHeight,
        body.offsetHeight,
        html.clientHeight,
        html.scrollHeight,
        html.offsetHeight,
      );

      // Calculate new window size with constraints
      const newWidth = Math.min(
        Math.max(contentWidth + padding, minWidth),
        maxWidth,
      );

      const newHeight = Math.min(
        Math.max(contentHeight + padding, minHeight),
        maxHeight,
      );

      console.log(
        `[useWindowResize] Content: ${contentWidth}x${contentHeight}`,
      );
      console.log(
        `[useWindowResize] Setting window size: ${newWidth}x${newHeight}`,
      );

      // Resize the window
      await currentWindow.setSize({
        width: newWidth,
        height: newHeight,
      });

      // Center the window after resize
      await currentWindow.center();
    } catch (error) {
      console.log(
        "[useWindowResize] Not in Tauri environment or resize failed:",
        error,
      );
    }
  };

  const scheduleResize = () => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }

    debounceTimer = setTimeout(() => {
      resizeToContent();
    }, debounceMs);
  };

  onMounted(() => {
    // Resize after initial mount
    setTimeout(resizeToContent, 100);

    // Resize after a delay to catch lazy-loaded content
    setTimeout(resizeToContent, 500);

    if (!observeChanges) {
      return;
    }

    // React to element size changes.
    resizeObserver = new ResizeObserver(() => {
      scheduleResize();
    });
    resizeObserver.observe(document.body);

    // React to DOM structure/content changes.
    mutationObserver = new MutationObserver(() => {
      scheduleResize();
    });
    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true,
    });
  });

  onBeforeUnmount(() => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }

    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }

    if (mutationObserver) {
      mutationObserver.disconnect();
      mutationObserver = null;
    }
  });

  return {
    resizeToContent,
  };
}
