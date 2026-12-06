import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Composer from '../components/chat/Composer';

vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));
import toast from 'react-hot-toast';

describe('Composer', () => {
  it('sends on Enter and clears the box; Shift+Enter adds a new line', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn().mockResolvedValue(true);
    render(<Composer onSend={onSend} />);
    const box = screen.getByLabelText('Message');
    await user.type(box, 'hello{Shift>}{Enter}{/Shift}world');
    expect(onSend).not.toHaveBeenCalled();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(onSend).toHaveBeenCalledWith({ text: 'hello\nworld', files: [] }));
    expect(box).toHaveValue('');
  });

  it('does not send empty messages', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    render(<Composer onSend={onSend} />);
    expect(screen.getByLabelText('Send message')).toBeDisabled();
    await user.type(screen.getByLabelText('Message'), '   {Enter}');
    expect(onSend).not.toHaveBeenCalled();
  });

  it('restores the text when sending fails (returns false)', async () => {
    const user = userEvent.setup();
    render(<Composer onSend={vi.fn().mockResolvedValue(false)} />);
    await user.type(screen.getByLabelText('Message'), 'keep me{Enter}');
    await waitFor(() => expect(screen.getByLabelText('Message')).toHaveValue('keep me'));
  });

  it('accepts allowed files, rejects bad types and oversize files', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const onSend = vi.fn().mockResolvedValue(true);
    render(<Composer onSend={onSend} />);
    const input = screen.getByTestId('file-input');

    await user.upload(input, new File(['x'], 'evil.html', { type: 'text/html' }));
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('not a supported'));

    const big = new File([new Uint8Array(11 * 1024 * 1024)], 'big.pdf', { type: 'application/pdf' });
    await user.upload(input, big);
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('larger than'));

    await user.upload(input, new File(['hi'], 'note.txt', { type: 'text/plain' }));
    expect(screen.getByText('note.txt', { selector: 'p' })).toBeInTheDocument();
    await user.click(screen.getByLabelText('Send message'));
    await waitFor(() => expect(onSend).toHaveBeenCalled());
    expect(onSend.mock.calls[0][0].files).toHaveLength(1);
  });

  it('limits attachments per message', async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(<Composer onSend={vi.fn()} />);
    const files = Array.from({ length: 6 }, (_, i) => new File(['x'], `f${i}.txt`, { type: 'text/plain' }));
    await user.upload(screen.getByTestId('file-input'), files);
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('up to 5'));
  });
});
