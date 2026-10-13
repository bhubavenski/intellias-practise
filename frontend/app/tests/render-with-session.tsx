import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { AuthProvider } from '~/features/auth/auth-provider';

/** Renders `ui` at `url`, in the AuthProvider; fake its session with `~/tests/session`. */
export function renderWithSession(ui: ReactNode, url = '/') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <AuthProvider>{ui}</AuthProvider>
    </MemoryRouter>
  );
}
