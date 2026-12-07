/* DOM helpers. User-supplied text is always inserted with textContent, never with innerHTML. */

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// Language follows the toggle in js/prime-profile.js, which sets <html lang="id|en">.
export const isEnglish = () => document.documentElement.lang === 'en';
export const t = (id, en) => (isEnglish() ? en : id);

// Builds an element. Children may be nodes, strings, numbers, arrays, or null/false (skipped).
export function h(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined || value === null || value === false) continue;
    if (name === 'class') node.className = value;
    else if (name === 'dataset') Object.assign(node.dataset, value);
    else if (name.startsWith('on') && typeof value === 'function') {
      node.addEventListener(name.slice(2).toLowerCase(), value);
    } else if (value === true) node.setAttribute(name, '');
    else node.setAttribute(name, String(value));
  }
  for (const child of children.flat()) {
    if (child === undefined || child === null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function notify(message, isError = false) {
  window.PrimeToast?.(message, isError);
}

// Disables a button and shows a label while an async action runs.
export function setBusy(button, busy, label = '…') {
  if (!button) return;
  if (busy) {
    if (!button.dataset.label) button.dataset.label = button.textContent;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.textContent = label;
  } else {
    button.disabled = false;
    button.removeAttribute('aria-busy');
    if (button.dataset.label) {
      button.textContent = button.dataset.label;
      delete button.dataset.label;
    }
  }
}

// Loading, empty, and error blocks. They reuse the existing .panel and .muted classes.
export function stateBlock(kind, message, action = null) {
  return h(
    'div',
    { class: `panel app-state app-state-${kind}`, role: kind === 'error' ? 'alert' : 'status' },
    h('p', { class: 'muted' }, message),
    action
  );
}
