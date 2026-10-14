import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, test } from 'vitest';
import Home from '../home';

afterEach(cleanup);

function renderHome() {
  return render(
    <MemoryRouter>
      <Home />
    </MemoryRouter>
  );
}

describe('Home', () => {
  test('introduces Library Community and invites the reader to join', () => {
    renderHome();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Read, note, and discuss all in one place' })
    ).toBeDefined();
    const ctas = screen.getAllByRole('link', { name: 'Join the community' });
    expect(ctas.map((cta) => cta.getAttribute('href'))).toEqual(['/register', '/register']);
  });
});
