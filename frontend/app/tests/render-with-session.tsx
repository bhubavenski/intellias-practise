import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { QueryProvider } from '~/api/query-provider';
import { AuthProvider } from '~/features/auth/auth-provider';

/** Renders `ui` at `url`, in a QueryProvider and the AuthProvider; fake the session with `~/tests/session`. */
export function renderWithSession(ui: ReactNode, url = '/') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <QueryProvider>
        <AuthProvider>{ui}</AuthProvider>
      </QueryProvider>
    </MemoryRouter>,
  );
}
