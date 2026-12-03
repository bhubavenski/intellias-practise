import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, test } from 'vitest';
import { Tabs } from '../tabs';

afterEach(cleanup);

const ITEMS = [
  { id: 'one', label: 'One' },
  { id: 'two', label: 'Two' },
  { id: 'three', label: 'Three' },
];

function Harness() {
  const [value, setValue] = useState('one');
  return <Tabs label="Numbers" items={ITEMS} value={value} onChange={setValue} />;
}

function selectedTab() {
  return screen.getAllByRole('tab').find((tab) => tab.getAttribute('aria-selected') === 'true');
}

describe('Tabs', () => {
  test('only the selected tab is in the tab order', () => {
    render(<Harness />);

    expect(screen.getAllByRole('tab').map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
  });

  test('moves the selection and the focus with the arrow keys, Home and End, wrapping around', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('tab', { name: 'One' }));

    await user.keyboard('{ArrowRight}');
    expect(selectedTab()?.textContent).toBe('Two');
    expect(document.activeElement).toBe(selectedTab());

    await user.keyboard('{End}');
    expect(selectedTab()?.textContent).toBe('Three');

    await user.keyboard('{ArrowRight}');
    expect(selectedTab()?.textContent).toBe('One');

    await user.keyboard('{ArrowLeft}');
    expect(selectedTab()?.textContent).toBe('Three');

    await user.keyboard('{Home}');
    expect(selectedTab()?.textContent).toBe('One');
  });
});
