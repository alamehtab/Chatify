import { useCallback, useEffect, useState } from 'react';

// Counts down from `start()` seconds to 0 (used for the OTP "resend" button).
export function useCountdown(initial = 0) {
  const [left, setLeft] = useState(initial);

  useEffect(() => {
    if (left <= 0) return undefined;
    const id = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);

  const start = useCallback((seconds) => setLeft(seconds), []);
  return [left, start];
}
