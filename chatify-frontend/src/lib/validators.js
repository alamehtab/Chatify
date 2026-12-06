// Mirrors the backend zod rules so users get instant feedback.
export const rules = {
  name: (v) => (!v.trim() ? 'Name is required' : v.trim().length > 60 ? 'Name is too long' : ''),
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter a valid email address'),
  username: (v) => (/^[a-zA-Z0-9_.]{3,30}$/.test(v.trim()) ? '' : 'Username must be 3-30 characters: letters, numbers, "_" or "."'),
  phone: (v) => (/^\+?[0-9]{7,15}$/.test(v.trim()) ? '' : 'Phone must be 7-15 digits, optionally starting with "+"'),
  password: (v) =>
    v.length < 8 ? 'Password must be at least 8 characters'
      : v.length > 72 ? 'Password must be at most 72 characters'
        : !/[A-Za-z]/.test(v) ? 'Password must contain a letter'
          : !/[0-9]/.test(v) ? 'Password must contain a number' : '',
  otp: (v) => (/^\d{6}$/.test(v) ? '' : 'Enter the 6-digit code'),
};

export function passwordStrength(pw) {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  return Math.min(score, 4); // 0..4
}

// validate({ name: rules.name, ... }, values) -> { field: message } (only failing fields)
export function validate(schema, values) {
  return Object.entries(schema).reduce((errors, [field, rule]) => {
    const message = rule(values[field] ?? '', values);
    return message ? { ...errors, [field]: message } : errors;
  }, {});
}
