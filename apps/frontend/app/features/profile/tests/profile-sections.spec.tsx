import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test } from 'vitest';
import { OwnProfileSections, profileWith } from './own-profile-sections';

afterEach(cleanup);

describe('ProfileSections', () => {
  test("hides the other sections' Edit buttons while one section is edited", async () => {
    const user = userEvent.setup();
    render(<OwnProfileSections profile={profileWith({})} />);

    await user.click(screen.getByRole('button', { name: 'Edit Interests' }));

    expect(screen.queryByRole('button', { name: 'Edit Social links' })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    screen.getByRole('button', { name: 'Edit Interests' });
    screen.getByRole('button', { name: 'Edit Social links' });
  });
});
