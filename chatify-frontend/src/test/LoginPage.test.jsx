import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }), Toaster: () => null }));
vi.mock('../api/auth');
vi.mock('../api/users');

import * as authApi from '../api/auth';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import { useAuthStore } from '../store/authStore';

const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/verify" element={<div>verify page</div>} />
      <Route path="/" element={<div>home page</div>} />
    </Routes>
  </MemoryRouter>
);

beforeEach(() => { vi.clearAllMocks(); useAuthStore.setState({ user: null, status: 'guest' }); });

describe('LoginPage', () => {
  it('validates empty fields', async () => {
    const user = userEvent.setup();
    renderAt('/login');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByText(/Enter your email, username or phone/)).toBeInTheDocument();
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it('logs in and stores the session', async () => {
    authApi.login.mockResolvedValue({ data: { data: { user: { id: '1', name: 'A' }, accessToken: 'a', refreshToken: 'r' } } });
    const user = userEvent.setup();
    renderAt('/login');
    await user.type(screen.getByLabelText('Email, username or phone'), 'alice');
    await user.type(screen.getByLabelText('Password'), 'Passw0rd!');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(screen.getByText('home page')).toBeInTheDocument());
    expect(authApi.login).toHaveBeenCalledWith({ identifier: 'alice', password: 'Passw0rd!' });
    expect(localStorage.getItem('chat.accessToken')).toBe('a');
  });

  it('shows the server error for wrong credentials', async () => {
    authApi.login.mockRejectedValue({ response: { status: 401, data: { message: 'Invalid credentials' } } });
    const user = userEvent.setup();
    renderAt('/login');
    await user.type(screen.getByLabelText('Email, username or phone'), 'alice');
    await user.type(screen.getByLabelText('Password'), 'bad');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Invalid credentials')).toBeInTheDocument();
  });

  it('sends unverified accounts to the OTP page', async () => {
    authApi.login.mockRejectedValue({ response: { status: 403, data: { message: 'Account not verified' } } });
    const user = userEvent.setup();
    renderAt('/login');
    await user.type(screen.getByLabelText('Email, username or phone'), 'a@b.co');
    await user.type(screen.getByLabelText('Password'), 'Passw0rd!');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('verify page')).toBeInTheDocument();
  });
});

describe('RegisterPage', () => {
  it('validates every field client-side', async () => {
    const user = userEvent.setup();
    renderAt('/register');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByText('Name is required')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText(/Username must be/)).toBeInTheDocument();
    expect(screen.getByText(/Phone must be/)).toBeInTheDocument();
    expect(authApi.register).not.toHaveBeenCalled();
  });

  it('submits valid data and moves to verification', async () => {
    authApi.register.mockResolvedValue({ data: { success: true } });
    const user = userEvent.setup();
    renderAt('/register');
    await user.type(screen.getByLabelText('Full name'), 'Jane Doe');
    await user.type(screen.getByLabelText('Email'), 'Jane@Example.com');
    await user.type(screen.getByLabelText('Username'), 'Jane_Doe');
    await user.type(screen.getByLabelText('Phone'), '+919876543210');
    await user.type(screen.getByLabelText('Password'), 'Passw0rd!x');
    await user.type(screen.getByLabelText('Confirm password'), 'Passw0rd!x');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('verify page')).toBeInTheDocument();
    expect(authApi.register).toHaveBeenCalledWith({ name: 'Jane Doe', email: 'jane@example.com', username: 'jane_doe', phone: '+919876543210', password: 'Passw0rd!x' });
  });

  it('shows a 409 under the clashing field', async () => {
    authApi.register.mockRejectedValue({ response: { status: 409, data: { message: 'Username is already registered' } } });
    const user = userEvent.setup();
    renderAt('/register');
    await user.type(screen.getByLabelText('Full name'), 'Jane');
    await user.type(screen.getByLabelText('Email'), 'j@e.com');
    await user.type(screen.getByLabelText('Username'), 'taken_name');
    await user.type(screen.getByLabelText('Phone'), '+919876543210');
    await user.type(screen.getByLabelText('Password'), 'Passw0rd!x');
    await user.type(screen.getByLabelText('Confirm password'), 'Passw0rd!x');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Username is already registered')).toBeInTheDocument();
  });
});
