import { api } from './client';

export const me = () => api.get('/users/me');
export const updateProfile = (payload) => api.patch('/users/me', payload);
export const changePassword = (payload) => api.patch('/users/me/password', payload);
export const requestChange = (payload) => api.post('/users/me/change/request', payload); // { field, value }
export const confirmChange = (otp) => api.post('/users/me/change/confirm', { otp });
export const search = (q, signal) => api.get('/users/search', { params: { q }, signal });
export const block = (userId) => api.post(`/users/${userId}/block`);
export const unblock = (userId) => api.delete(`/users/${userId}/block`);
export const blocked = () => api.get('/users/blocked');
export const adminList = (params) => api.get('/users', { params });
