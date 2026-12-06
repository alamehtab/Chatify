import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import AuthLayout from '../components/AuthLayout';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import OtpInput from '../components/ui/OtpInput';
import * as authApi from '../api/auth';
import { getErrorMessage, getFieldErrors } from '../api/client';
import { useCountdown } from '../hooks/useCountdown';
import { LIMITS } from '../lib/config';
import { rules } from '../lib/validators';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState('email'); // 'email' | 'reset'
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [left, startCountdown] = useCountdown(0);

  const sendCode = async (e) => {
    e?.preventDefault();
    const emailError = rules.email(email);
    if (emailError) return setErrors({ email: emailError });
    setLoading(true);
    try {
      await authApi.forgotPassword(email.trim().toLowerCase());
      toast.success('If an account exists for this email, a code was sent.');
      startCountdown(LIMITS.otpResendSeconds);
      setErrors({});
      setStep('reset');
    } catch (err) { setErrors({ email: getErrorMessage(err) }); } finally { setLoading(false); }
  };

  const reset = async (e) => {
    e.preventDefault();
    const found = {};
    if (rules.otp(otp)) found.otp = rules.otp(otp);
    if (rules.password(password)) found.password = rules.password(password);
    if (password !== confirm) found.confirm = 'Passwords do not match';
    setErrors(found);
    if (Object.keys(found).length) return;

    setLoading(true);
    try {
      await authApi.resetPassword({ email: email.trim().toLowerCase(), otp, newPassword: password });
      toast.success('Password updated. Please log in.');
      navigate('/login', { replace: true });
    } catch (err) {
      const fields = getFieldErrors(err);
      setErrors(Object.keys(fields).length ? { password: fields.newPassword || fields.otp, ...fields } : { otp: getErrorMessage(err) });
    } finally { setLoading(false); }
  };

  return (
    <AuthLayout
      title={step === 'email' ? 'Forgot your password?' : 'Set a new password'}
      subtitle={step === 'email' ? "Enter your email and we'll send you a verification code." : `Enter the code sent to ${email} and choose a new password.`}
      footer={<Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:underline dark:text-brand-400"><ArrowLeft className="h-4 w-4" /> Back to log in</Link>}>
      {step === 'email' ? (
        <form onSubmit={sendCode} className="space-y-4" noValidate>
          <Input label="Email" type="email" icon={Mail} autoFocus autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setErrors({}); }} error={errors.email} placeholder="you@example.com" />
          <Button type="submit" size="lg" className="w-full" loading={loading}>Send code</Button>
        </form>
      ) : (
        <form onSubmit={reset} className="space-y-5" noValidate>
          <OtpInput value={otp} onChange={(v) => { setOtp(v); setErrors((x) => ({ ...x, otp: '' })); }} error={errors.otp} />
          <Input label="New password" type="password" icon={Lock} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} placeholder="At least 8 characters, with a number" />
          <Input label="Confirm new password" type="password" icon={Lock} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
          <Button type="submit" size="lg" className="w-full" loading={loading}>Reset password</Button>
          <p className="text-center text-sm text-slate-500">
            <button type="button" onClick={sendCode} disabled={left > 0 || loading} className="font-semibold text-brand-600 hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline dark:text-brand-400">
              {left > 0 ? `Resend code in ${left}s` : 'Resend code'}
            </button>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
