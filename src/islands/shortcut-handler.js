/**
 * Clipboard export for keyboard shortcuts and context menus.
 */
import { MarkdownStrategy } from '../converter/strategies/markdown.js';
import { registerHandler } from './message-bus.js';
import { showNotification } from './notification.js';

const markdownStrategy = new MarkdownStrategy();

export function initShortcutHandlerIsland() {
  registerHandler('convertAndCopy', (msg) => handleConvertAndCopy(msg));
}

async function handleConvertAndCopy({ html, metadata }) {
  try {
    const markdown = markdownStrategy.convert(html, { metadata });
    await navigator.clipboard.writeText(markdown);
    showNotification('Copied as Markdown!');
    return { success: true };
  } catch (e) {
    showNotification('Copy failed: ' + e.message, true);
    return { success: false, error: e.message };
  }
}
