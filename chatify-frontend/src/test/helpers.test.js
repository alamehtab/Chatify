import { describe, expect, it } from 'vitest';
import { formatBytes, formatChatTime, formatDayLabel, initials, lastMessagePreview, avatarColor } from '../lib/format';
import { passwordStrength, rules, validate } from '../lib/validators';
import { getErrorMessage, getFieldErrors } from '../api/client';

describe('format helpers', () => {
  it('builds initials', () => {
    expect(initials('Jane Doe')).toBe('JD');
    expect(initials('  madonna ')).toBe('M');
    expect(initials('')).toBe('?');
  });
  it('formats bytes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });
  it('labels days', () => {
    expect(formatDayLabel(new Date())).toBe('Today');
    const y = new Date(); y.setDate(y.getDate() - 1);
    expect(formatDayLabel(y)).toBe('Yesterday');
    expect(formatChatTime(y)).toBe('Yesterday');
    expect(formatChatTime(null)).toBe('');
  });
  it('is deterministic for avatar colours', () => {
    expect(avatarColor('abc')).toBe(avatarColor('abc'));
  });
  it('previews last messages', () => {
    const base = { sender: 'me', type: 'text', text: 'hello', isDeleted: false };
    expect(lastMessagePreview({ lastMessage: base }, 'me')).toBe('You: hello');
    expect(lastMessagePreview({ lastMessage: { ...base, sender: 'x' } }, 'me')).toBe('hello');
    expect(lastMessagePreview({ lastMessage: { ...base, text: '', type: 'image' } }, 'me')).toContain('Photo');
    expect(lastMessagePreview({ lastMessage: { ...base, isDeleted: true } }, 'x')).toContain('deleted');
    expect(lastMessagePreview({ lastMessage: null }, 'me')).toBe('');
  });
});

describe('validators (mirror backend rules)', () => {
  it('validates fields', () => {
    expect(rules.email('a@b.co')).toBe('');
    expect(rules.email('nope')).not.toBe('');
    expect(rules.username('ab')).not.toBe('');
    expect(rules.username('good_name.1')).toBe('');
    expect(rules.phone('+919876543210')).toBe('');
    expect(rules.phone('12ab')).not.toBe('');
    expect(rules.password('short1')).not.toBe('');
    expect(rules.password('longpassword')).toMatch(/number/);
    expect(rules.password('12345678')).toMatch(/letter/);
    expect(rules.password('Passw0rd!')).toBe('');
    expect(rules.otp('123456')).toBe('');
    expect(rules.otp('12345')).not.toBe('');
  });
  it('validate() returns only failing fields', () => {
    expect(validate({ email: rules.email, name: rules.name }, { email: 'bad', name: 'Ok' })).toEqual({ email: expect.any(String) });
  });
  it('scores password strength 0-4', () => {
    expect(passwordStrength('')).toBe(0);
    expect(passwordStrength('Abcdefg1!xyz')).toBe(4);
  });
});

describe('error helpers', () => {
  it('prefers the server message', () => {
    expect(getErrorMessage({ response: { data: { message: 'Nope' } } })).toBe('Nope');
    expect(getErrorMessage({ code: 'ERR_NETWORK' })).toMatch(/Cannot reach/);
    expect(getErrorMessage({})).toMatch(/Something went wrong/);
  });
  it('maps validation errors to fields', () => {
    expect(getFieldErrors({ response: { data: { errors: [{ field: 'email', message: 'bad' }, { field: 'email', message: 'dup' }] } } })).toEqual({ email: 'bad' });
    expect(getFieldErrors({})).toEqual({});
  });
});
