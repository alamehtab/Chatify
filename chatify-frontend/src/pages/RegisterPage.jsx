import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AtSign, Lock, Mail, Phone, User } from 'lucide-react';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import AuthLayout from '../components/AuthLayout';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import * as authApi from '../api/auth';
import { getErrorMessage, getFieldErrors } from '../api/client';
import { passwordStrength, rules, validate } from '../lib/validators';

const schema = {
  name: rules.name, email: rules.email, username: rules.username, phone: rules.phone, password: rules.password,
  confirm: (v, all) => (v === all.password ? '' : 'Passwords do not match'),
};
const strengthLabels = ['Too weak', 'Weak', 'Okay', 'Good', 'Strong'];
const strengthColors = ['bg-red-500', 'bg-orange-500', 'bg-amber-500', 'bg-lime-500', 'bg-emerald-500'];

export default function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', username: '', phone: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors((x) => ({ ...x, [k]: '' })); };
  const strength = passwordStrength(form.password);

  const submit = async (e) => {
    e.preventDefault();
    const found = validate(schema, form);
    setErrors(found);
    if (Object.keys(found).length) return;

    setLoading(true);
    try {
      const email = form.email.trim().toLowerCase();
      await authApi.register({ name: form.name.trim(), email, username: form.username.trim().toLowerCase(), phone: form.phone.trim(), password: form.password });
      toast.success('Account created! Check your email for the code.');
      navigate('/verify', { state: { email, resend: true } });
    } catch (err) {
      const fields = getFieldErrors(err);
      if (Object.keys(fields).length) setErrors(fields);
      else {
        const msg = getErrorMessage(err);
        // 409 messages name the clashing field, so show them under it.
        const key = /email/i.test(msg) ? 'email' : /username/i.test(msg) ? 'username' : /phone/i.test(msg) ? 'phone' : null;
        if (err?.response?.status === 409 && key) setErrors({ [key]: msg }); else toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Create your account" subtitle="Join in under a minute. We'll email you a verification code."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-brand-600 hover:underline dark:text-brand-400">Log in</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input label="Full name" icon={User} autoComplete="name" autoFocus value={form.name} onChange={set('name')} error={errors.name} placeholder="Jane Doe" />
        <Input label="Email" type="email" icon={Mail} autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} placeholder="jane@example.com" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Username" icon={AtSign} autoComplete="username" value={form.username} onChange={set('username')} error={errors.username} placeholder="jane_doe" />
          <Input label="Phone" type="tel" icon={Phone} autoComplete="tel" value={form.phone} onChange={set('phone')} error={errors.phone} placeholder="+919876543210" />
        </div>
        <div>
          <Input label="Password" type="password" icon={Lock} autoComplete="new-password" value={form.password} onChange={set('password')} error={errors.password} placeholder="At least 8 characters, with a number" />
          {form.password && (
            <div className="mt-2 flex items-center gap-3" aria-live="polite">
              <div className="flex flex-1 gap-1">{[0, 1, 2, 3].map((i) => <div key={i} className={clsx('h-1.5 flex-1 rounded-full transition-colors', i < strength ? strengthColors[strength] : 'bg-slate-200 dark:bg-slate-700')} />)}</div>
              <span className="w-16 text-right text-xs text-slate-500">{strengthLabels[strength]}</span>
            </div>
          )}
        </div>
        <Input label="Confirm password" type="password" icon={Lock} autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} placeholder="Repeat your password" />
        <Button type="submit" size="lg" className="w-full" loading={loading}>Create account</Button>
      </form>
    </AuthLayout>
  );
}
