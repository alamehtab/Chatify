import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MessageBubble from '../components/chat/MessageBubble';

const base = { id: 'm1', sender: { id: 'u1', name: 'Ann', username: 'ann' }, text: 'hi there', attachments: [], isDeleted: false, createdAt: new Date().toISOString() };
const handlers = { onDelete: vi.fn(), onRetry: vi.fn(), onDiscard: vi.fn(), onOpenImage: vi.fn() };

describe('MessageBubble', () => {
  it('renders text and offers delete-for-everyone only on own messages', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<MessageBubble message={base} mine {...handlers} />);
    expect(screen.getByText('hi there')).toBeInTheDocument();
    await user.click(screen.getByLabelText('Message options'));
    expect(screen.getByText('Delete for everyone')).toBeInTheDocument();
    await user.click(screen.getByText('Delete for me'));
    expect(handlers.onDelete).toHaveBeenCalledWith(base, false);

    rerender(<MessageBubble message={base} mine={false} {...handlers} />);
    await user.click(screen.getByLabelText('Message options'));
    expect(screen.queryByText('Delete for everyone')).not.toBeInTheDocument();
  });

  it('shows a tombstone for deleted messages', () => {
    render(<MessageBubble message={{ ...base, isDeleted: true, text: null }} mine {...handlers} />);
    expect(screen.getByText('This message was deleted')).toBeInTheDocument();
    expect(screen.queryByLabelText('Message options')).not.toBeInTheDocument();
  });

  it('shows retry/discard for failed messages', async () => {
    const user = userEvent.setup();
    const failed = { ...base, id: 't1', tempId: 't1', status: 'failed', error: 'Boom' };
    render(<MessageBubble message={failed} mine {...handlers} />);
    expect(screen.getByText('Boom')).toBeInTheDocument();
    await user.click(screen.getByText('Retry'));
    expect(handlers.onRetry).toHaveBeenCalledWith(failed);
    await user.click(screen.getByText('Discard'));
    expect(handlers.onDiscard).toHaveBeenCalled();
  });

  it('shows the sender name in groups for other people', () => {
    render(<MessageBubble message={base} mine={false} showSender {...handlers} />);
    expect(screen.getByText('Ann')).toBeInTheDocument();
  });
});
