import { cleanup, render, screen } from '@testing-library/react';
import { createRoutesStub } from 'react-router';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { BioForm } from '~/features/profile/bio-form';
import App, { loader } from '~/root';
import { SAMPLE_BIO } from '~/sample-form-values';

const serverConfig = vi.hoisted(() => ({ PREFILL_FORMS: false }));
vi.mock('~/server-config.server', () => ({ SERVER_CONFIG: serverConfig }));

afterEach(() => {
  cleanup();
  serverConfig.PREFILL_FORMS = false;
});

function EmptyBioForm() {
  return <BioForm saved="" onSaved={() => {}} onCancel={() => {}} />;
}

async function bioOfEmptyForm() {
  const Stub = createRoutesStub([
    {
      id: 'root',
      path: '/',
      Component: App,
      loader,
      children: [{ index: true, Component: EmptyBioForm }],
    },
  ]);
  render(<Stub />);
  return (await screen.findByLabelText<HTMLTextAreaElement>('Bio')).value;
}

describe('Root route', () => {
  test("starts the forms with sample data when the server's PREFILL_FORMS is on", async () => {
    serverConfig.PREFILL_FORMS = true;

    expect(await bioOfEmptyForm()).toBe(SAMPLE_BIO);
  });

  test("leaves the forms empty when the server's PREFILL_FORMS is off", async () => {
    expect(await bioOfEmptyForm()).toBe('');
  });
});
