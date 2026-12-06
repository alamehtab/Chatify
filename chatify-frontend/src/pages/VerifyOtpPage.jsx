import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import AuthLayout from '../components/AuthLayout';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import OtpInput from '../components/ui/OtpInput';
import * as authApi from '../api/auth';
import { getErrorMessage } from '../api/client';
import { useAuthStore } from '../store/authStore';
import { useCountdown } from '../hooks/useCountdown';
import { LIMITS } from '../lib/config';
import { rules } from '../lib/validators';

export default function VerifyOtpPage() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const verifyRegistration = useAuthStore((s) => s.verifyRegistration);

  const [email, setEmail] = useState(state?.email || '');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [left, startCountdown] = useCountdown(state?.resend ? LIMITS.otpResendSeconds : 0);
  const submitting = useRef(false);

  const submit = async (code = otp) => {
    if (submitting.current) return;
    const emailError = rules.email(email);
    if (emailError) return setError(emailError);
    if (rules.otp(code)) return setError(rules.otp(code));

    submitting.current = true;
    setLoading(true);
    try {
      await verifyRegistration(email.trim().toLowerCase(), code);
      toast.success('Account verified. Welcome!');
      navigate('/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setOtp('');
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  const resend = async () => {
    const emailError = rules.email(email);
    if (emailError) return setError(emailError);
    setResending(true);
    try {
      await authApi.resendOtp(email.trim().toLowerCase());
      toast.success('If a pending registration exists, a new code was sent.');
      startCountdown(LIMITS.otpResendSeconds);
    } catch (err) {
      const msg = getErrorMessage(err);
      toast.error(msg);
      if (err?.response?.status === 429) startCountdown(LIMITS.otpResendSeconds);
    } finally { setResending(false); }
  };

  return (
    <AuthLayout title="Verify your email"
      subtitle={email ? `Enter the 6-digit code we sent to ${email}.` : 'Enter your email and the 6-digit code we sent you.'}
      footer={<>Wrong account? <Link to="/register" className="font-semibold text-brand-600 hover:underline dark:text-brand-400">Start over</Link></>}>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-6" noValidate>
        {!state?.email && <Input label="Email" type="email" icon={Mail} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />}
        <OtpInput value={otp} onChange={(v) => { setError(''); setOtp(v); if (v.length === 6) submit(v); }} error={error} disabled={loading} />
        <Button type="submit" size="lg" className="w-full" loading={loading} disabled={otp.length !== 6}>Verify & continue</Button>
        <p className="text-center text-sm text-slate-500">
          Didn't get the code?{' '}
          <button type="button" onClick={resend} disabled={left > 0 || resending}
            className="font-semibold text-brand-600 hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline dark:text-brand-400">
            {left > 0 ? `Resend in ${left}s` : resending ? 'Sending…' : 'Resend code'}
          </button>
        </p>
      </form>
    </AuthLayout>
  );
}
