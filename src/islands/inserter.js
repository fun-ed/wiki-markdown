/**
 * Inserts Markdown into Jira and Confluence editors.
 */
import J2M from 'jira2md';
import { registerHandler } from './message-bus.js';
import { showNotification } from './notification.js';

const richTextTags = new Set('P BR HR H1 H2 H3 H4 H5 H6 STRONG B EM I S DEL BLOCKQUOTE UL OL LI PRE CODE A IMG TABLE THEAD TBODY TFOOT TR TH TD'.split(' '));
const discardedTags = new Set('SCRIPT STYLE TEMPLATE IFRAME OBJECT EMBED SVG MATH BUTTON INPUT SELECT TEXTAREA NOSCRIPT'.split(' '));

export function initInserterIsland() {
  registerHandler('insertMarkdownToJira', ({ markdown, jiraMarkup }) => insertToEditor(markdown, jiraMarkup));
  registerHandler('insertFromClipboard', handleInsertFromClipboard);
}

async function insertToEditor(markdown, jiraMarkup = markdown) {
  const editors = [...document.querySelectorAll('.ProseMirror[contenteditable="true"]')]
    .filter((editor) => editor.getClientRects().length > 0 && getComputedStyle(editor).visibility === 'visible');

  if (editors.length > 0) {
    const selection = window.getSelection();
    const editor = editors.find((candidate) => containsSelection(candidate, selection)) ||
      editors.find((candidate) => candidate.contains(document.activeElement)) ||
      (editors.length === 1 ? editors[0] : null);
    if (!editor) return { success: false, error: 'Focus the editor you want to paste into and try again.' };
    return insertViaProseMirror(editor, markdown, selection);
  }

  if (document.querySelector('#tinymce, .mce-content-body')) {
    return insertViaTinyMCE(renderPasteHtml(markdown));
  }

  const textarea = document.querySelector(
    'textarea[name="description"], textarea[name="comment"], textarea.wiki-edit'
  );
  if (textarea) {
    textarea.value = jiraMarkup;
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    textarea.dispatchEvent(new Event('change', { bubbles: true }));
    return { success: true, method: 'textarea' };
  }

  return { success: false, error: 'No editable field found. Please open an editor first.' };
}

function containsSelection(editor, selection) {
  return selection?.rangeCount > 0 &&
    editor.contains(selection.anchorNode) && editor.contains(selection.focusNode);
}

function waitForEditorUpdate() {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

async function insertViaProseMirror(editor, markdown, selection) {
  try {
    const html = renderPasteHtml(markdown);
    if (!html) return { success: false, error: 'There is no supported content to paste.' };

    const hasSelection = containsSelection(editor, selection);
    const range = hasSelection ? selection.getRangeAt(0).cloneRange() : document.createRange();
    if (!hasSelection) {
      let end = editor;
      while (end.lastChild && !end.lastChild.matches?.('[contenteditable="false"], br, img, hr')) {
        end = end.lastChild;
      }
      if (end.lastChild?.matches?.('br.ProseMirror-trailingBreak')) {
        range.setStartBefore(end.lastChild);
      } else {
        range.selectNodeContents(end);
      }
      range.collapse(false);
    }
    if (!editor.matches(':focus-within')) {
      editor.focus();
      await waitForEditorUpdate();
    }
    if (!editor.matches(':focus-within')) {
      return { success: false, error: 'The editor lost focus. Set the cursor and try again.' };
    }
    selection.removeAllRanges();
    selection.addRange(range.cloneRange());

    // Let the editor synchronize its own selection before it handles paste.
    await waitForEditorUpdate();
    if (!editor.matches(':focus-within') || !containsSelection(editor, selection) ||
        range.compareBoundaryPoints(Range.START_TO_START, selection.getRangeAt(0)) !== 0 ||
        range.compareBoundaryPoints(Range.END_TO_END, selection.getRangeAt(0)) !== 0) {
      return { success: false, error: 'The editor selection changed. Set the cursor and try again.' };
    }

    const clipboardData = new DataTransfer();
    // ProseMirror otherwise merges the first open block into the current paragraph.
    const pasteHtml = /^<(?:h[1-6]|ol|ul|pre|blockquote|table|hr)\b/.test(html)
      ? `<div data-pm-slice="0 0 []">${html}</div>`
      : html;
    clipboardData.setData('text/html', pasteHtml);
    clipboardData.setData('text/plain', markdown);
    const pasteEvent = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData });
    if (pasteEvent.wrappedJSObject && typeof cloneInto === 'function') {
      // Gecko isolates synthetic clipboard entries from page listeners.
      const pasteData = { 'text/html': pasteHtml, 'text/plain': markdown };
      const pageClipboard = cloneInto({
        types: Object.keys(pasteData),
        files: [],
        items: [],
        getData: (type) => type === 'text/html' || type === 'text/plain' ? pasteData[type] : '',
      }, window, { cloneFunctions: true });
      Object.defineProperty(pasteEvent.wrappedJSObject, 'clipboardData', { value: pageClipboard });
    }
    const before = editor.innerHTML;
    const handled = !editor.dispatchEvent(pasteEvent);
    if (!handled || editor.innerHTML === before) {
      return { success: false, error: 'Insertion could not be confirmed. Check the editor before pasting manually.' };
    }
    return { success: true, method: 'prosemirror-paste' };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

function renderPasteHtml(markdown) {
  const template = document.createElement('template');
  const range = template.content.ownerDocument.createRange();
  template.content.append(range.createContextualFragment(J2M.md_to_html(markdown)));

  for (const node of [...template.content.querySelectorAll('*')].reverse()) {
    if (node.namespaceURI !== 'http://www.w3.org/1999/xhtml' || discardedTags.has(node.tagName)) {
      node.remove();
    } else if (!richTextTags.has(node.tagName)) {
      node.replaceWith(...node.childNodes);
    } else {
      for (const { name, value } of [...node.attributes]) {
        if (!isPasteAttribute(node.tagName, name, value)) node.removeAttribute(name);
      }
    }
  }
  return template.innerHTML.trim();
}

function isPasteAttribute(tag, name, value) {
  if (tag === 'OL') return name === 'start' && /^-?\d+$/.test(value);
  if (tag === 'CODE') return name === 'class' && /^language-[\w+-]+$/.test(value);
  if (tag === 'IMG' && name === 'alt') return true;

  const link = tag === 'A' && name === 'href';
  const image = tag === 'IMG' && name === 'src';
  if (!link && !image) return false;
  if (image && /^data:image\/(?:png|jpeg|gif|webp);base64,[\da-z+/]+=*$/i.test(value)) return true;
  try {
    const { protocol } = new URL(value);
    return protocol === 'https:' || protocol === 'http:' || (link && protocol === 'mailto:');
  } catch {
    return false;
  }
}

function insertViaTinyMCE(html) {
  if (!html) return { success: false, error: 'There is no supported content to paste.' };
  try {
    if (window.tinymce?.activeEditor) {
      window.tinymce.activeEditor.setContent(html);
      return { success: true, method: 'tinymce' };
    }
    return { success: false, error: 'TinyMCE not accessible' };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

async function handleInsertFromClipboard() {
  try {
    const markdown = await navigator.clipboard.readText();
    if (!markdown.trim()) {
      showNotification('Clipboard is empty', true);
      return { success: false };
    }
    const result = await insertToEditor(markdown);
    showNotification(result.success ? 'Inserted from clipboard!' : result.error, !result.success);
    return result;
  } catch (e) {
    showNotification('Insert failed: ' + e.message, true);
    return { success: false, error: e.message };
  }
}
