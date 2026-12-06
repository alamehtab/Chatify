import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import OtpInput from '../components/ui/OtpInput';

function Harness() {
  const [v, setV] = useState('');
  return <><OtpInput value={v} onChange={setV} /><output data-testid="val">{v}</output></>;
}

describe('OtpInput', () => {
  it('types digits, auto-advances and ignores letters', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.type(screen.getByLabelText('Digit 1'), '12a3');
    expect(screen.getByTestId('val')).toHaveTextContent('123');
  });

  it('supports paste', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByLabelText('Digit 1'));
    await user.paste('987654');
    expect(screen.getByTestId('val')).toHaveTextContent('987654');
  });

  it('backspace removes digits', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.type(screen.getByLabelText('Digit 1'), '1234');
    await user.keyboard('{Backspace}{Backspace}');
    expect(screen.getByTestId('val')).toHaveTextContent(/^12$/);
  });
});
