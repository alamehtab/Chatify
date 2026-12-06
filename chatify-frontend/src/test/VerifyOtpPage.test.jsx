import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }), Toaster: () => null }));
vi.mock('../api/auth');
vi.mock('../api/users');

import * as authApi from '../api/auth';
import VerifyOtpPage from '../pages/VerifyOtpPage';
import { useAuthStore } from '../store/authStore';

const renderPage = (state) => render(
  <MemoryRouter initialEntries={[{ pathname: '/verify', state }]}>
    <Routes><Route path="/verify" element={<VerifyOtpPage />} /><Route path="/" element={<div>home page</div>} /></Routes>
  </MemoryRouter>
);

beforeEach(() => { vi.clearAllMocks(); useAuthStore.setState({ user: null, status: 'guest' }); });

describe('VerifyOtpPage', () => {
  it('keeps showing the server error after a wrong code (regression)', async () => {
    authApi.verifyOtp.mockRejectedValue({ response: { status: 400, data: { message: 'Incorrect OTP' } } });
    const user = userEvent.setup();
    renderPage({ email: 'a@b.co' });
    await user.type(screen.getByLabelText('Digit 1'), '123456');
    expect(await screen.findByText('Incorrect OTP')).toBeInTheDocument();
    expect(screen.getByLabelText('Digit 1')).toHaveValue(''); // boxes were cleared, error must stay
    expect(screen.getByText('Incorrect OTP')).toBeInTheDocument();
  });

  it('verifies automatically when the 6th digit is typed and logs in', async () => {
    authApi.verifyOtp.mockResolvedValue({ data: { data: { user: { id: '1', name: 'A' }, accessToken: 'a', refreshToken: 'r' } } });
    const user = userEvent.setup();
    renderPage({ email: 'A@B.co' });
    await user.type(screen.getByLabelText('Digit 1'), '654321');
    expect(await screen.findByText('home page')).toBeInTheDocument();
    expect(authApi.verifyOtp).toHaveBeenCalledWith({ email: 'a@b.co', otp: '654321' });
  });

  it('starts with the resend button on cooldown after registering', () => {
    renderPage({ email: 'a@b.co', resend: true });
    expect(screen.getByRole('button', { name: /Resend in 60s/ })).toBeDisabled();
  });
});
