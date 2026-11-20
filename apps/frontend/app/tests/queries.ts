import { screen } from '@testing-library/react';

/** The text of what describes `element`, such as a field's hint or error. */
export function descriptionOf(element: HTMLElement) {
  const id = element.getAttribute('aria-describedby');
  return id ? document.getElementById(id)?.textContent : undefined;
}

/**
 * The names of the chips' Remove buttons. While a ChipCombobox's list is open, Headless UI hides
 * the rest of the page from screen readers, chips too, so the hidden buttons count.
 */
export function removeButtonNames() {
  return screen
    .queryAllByRole('button', { name: /^Remove /, hidden: true })
    .map((button) => button.getAttribute('aria-label'));
}
