import { useState } from 'react';
import { Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import Input from '../ui/Input';
import OtpInput from '../ui/OtpInput';
import * as usersApi from '../../api/users';
import { getErrorMessage, getFieldErrors } from '../../api/client';
import { useAuthStore } from '../../store/authStore';
import { useCountdown } from '../../hooks/useCountdown';
import { LIMITS } from '../../lib/config';
import { rules } from '../../lib/validators';

const META = {
  username: { title: 'Change username', label: 'New username', rule: rules.username, type: 'text', placeholder: 'new_username', norm: (v) => v.trim().toLowerCase() },
  email: { title: 'Change email', label: 'New email address', rule: rules.email, type: 'email', placeholder: 'new@example.com', norm: (v) => v.trim().toLowerCase() },
  phone: { title: 'Change phone number', label: 'New phone number', rule: rules.phone, type: 'tel', placeholder: '+919876543210', norm: (v) => v.trim() },
};

// Two steps, as required by the API: request (OTP is emailed) -> confirm with the OTP.
export default function ChangeFieldModal({ field, onClose }) {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const meta = META[field];

  const [step, setStep] = useState('enter');
  const [value, setValue] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [left, startCountdown] = useCountdown(0);

  const request = async () => {
    const msg = meta.rule(value);
    if (msg) return setError(msg);
    setLoading(true);
    try {
      await usersApi.requestChange({ field, value: meta.norm(value) });
      setSentTo(field === 'email' ? meta.norm(value) : user.email); // email changes are confirmed on the NEW address
      startCountdown(LIMITS.otpResendSeconds);
      setError('');
      setStep('otp');
    } catch (err) {
      const fields = getFieldErrors(err);
      setError(fields.value || getErrorMessage(err));
      if (err?.response?.status === 429) startCountdown(LIMITS.otpResendSeconds);
    } finally { setLoading(false); }
    return undefined;
  };

  const confirm = async () => {
    if (rules.otp(otp)) return setError(rules.otp(otp));
    setLoading(true);
    try {
      const { data } = await usersApi.confirmChange(otp);
      setUser(data.data.user);
      toast.success(data.message || 'Updated');
      onClose();
    } catch (err) { setError(getErrorMessage(err)); setOtp(''); } finally { setLoading(false); }
    return undefined;
  };

  if (!meta) return null;
  return (
    <Modal open onClose={onClose} title={meta.title}
      footer={step === 'enter'
        ? <><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={loading} onClick={request}>Send code</Button></>
        : <><Button variant="ghost" onClick={() => { setStep('enter'); setOtp(''); setError(''); }}>Back</Button><Button loading={loading} disabled={otp.length !== 6} onClick={confirm}>Confirm change</Button></>}>
      {step === 'enter' ? (
        <form onSubmit={(e) => { e.preventDefault(); request(); }} className="space-y-3">
          <p className="text-sm text-slate-500">Current {field}: <span className="font-medium text-slate-700 dark:text-slate-200">{user[field]}</span></p>
          <Input label={meta.label} type={meta.type} autoFocus value={value} onChange={(e) => { setValue(e.target.value); setError(''); }} error={error} placeholder={meta.placeholder} />
          <p className="text-xs text-slate-500">For your security we will email a verification code to {field === 'email' ? 'the new address' : user.email}.</p>
        </form>
      ) : (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-xl bg-brand-50 p-3 text-sm text-brand-800 dark:bg-brand-500/10 dark:text-brand-200"><Mail className="mt-0.5 h-4 w-4 shrink-0" /><span>Enter the 6-digit code sent to <strong>{sentTo}</strong>.</span></div>
          <OtpInput value={otp} onChange={(v) => { setOtp(v); setError(''); }} error={error} />
          <p className="text-center text-sm text-slate-500">
            <button type="button" disabled={left > 0 || loading} onClick={request} className="font-semibold text-brand-600 hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline dark:text-brand-400">{left > 0 ? `Resend in ${left}s` : 'Resend code'}</button>
          </p>
        </div>
      )}
    </Modal>
  );
}
