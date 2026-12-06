import { api } from './client';

export const register = (payload) => api.post('/auth/register', payload);
export const verifyOtp = (payload) => api.post('/auth/verify-otp', payload);
export const resendOtp = (email) => api.post('/auth/resend-otp', { email });
export const login = (payload) => api.post('/auth/login', payload);
export const logout = (refreshToken) => api.post('/auth/logout', { refreshToken });
export const logoutAll = () => api.post('/auth/logout-all');
export const forgotPassword = (email) => api.post('/auth/forgot-password', { email });
export const resetPassword = (payload) => api.post('/auth/reset-password', payload);
