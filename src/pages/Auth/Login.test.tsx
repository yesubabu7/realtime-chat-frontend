import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Login from './Login';

// Replace the network and auth state; everything else (the form library,
// Zod validation, routing) runs for real.
const mocks = vi.hoisted(() => ({ login: vi.fn(), authLogin: vi.fn() }));
vi.mock('../../api/auth', () => ({ login: mocks.login }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ login: mocks.authLogin }) }));
vi.mock('react-hot-toast', () => ({ default: { error: vi.fn() } }));

const renderLogin = () =>
  render(
    <MemoryRouter initialEntries={[{ pathname: '/login', state: { from: '/c/42' } }]}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/c/:id" element={<p>chat page</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe('Login page', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows field errors and does not call the API when the form is invalid', async () => {
    renderLogin();
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Enter a valid email')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(mocks.login).not.toHaveBeenCalled();
  });

  it('logs in and returns to the page that required login', async () => {
    const user = { id: 'u1', username: 'alice' };
    mocks.login.mockResolvedValue({ data: { accessToken: 'token', user } });
    renderLogin();

    await userEvent.type(screen.getByLabelText('Email'), ' alice@example.com ');
    await userEvent.type(screen.getByLabelText('Password'), 'secret-pass');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('chat page')).toBeInTheDocument();
    expect(mocks.login).toHaveBeenCalledWith({ email: 'alice@example.com', password: 'secret-pass' });
    expect(mocks.authLogin).toHaveBeenCalledWith('token', user);
  });

  it("puts the server's field errors under the matching input", async () => {
    mocks.login.mockRejectedValue(
      new AxiosError('Bad Request', '400', undefined, undefined, {
        status: 400,
        statusText: 'Bad Request',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { error: 'Validation failed', details: [{ field: 'email', message: 'Email is blocked' }] },
      }),
    );
    renderLogin();

    await userEvent.type(screen.getByLabelText('Email'), 'alice@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'secret-pass');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Email is blocked')).toBeInTheDocument();
  });
});
