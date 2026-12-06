import clsx from 'clsx';
import { AlertCircle, Ban, ChevronDown, Clock, RotateCw, Trash2, X } from 'lucide-react';
import Menu from '../ui/Menu';
import { FileAttachment, ImageAttachment } from './Attachments';
import { avatarColor, formatTime } from '../../lib/format';

export default function MessageBubble({ message, mine, showSender, onDelete, onRetry, onDiscard, onOpenImage }) {
  const sending = message.status === 'sending';
  const failed = message.status === 'failed';
  const images = message.attachments.filter((a) => a.mimeType?.startsWith('image/'));
  const files = message.attachments.filter((a) => !a.mimeType?.startsWith('image/'));

  const menuItems = [
    { label: 'Delete for me', icon: Trash2, onClick: () => onDelete(message, false) },
    { label: 'Delete for everyone', icon: Ban, danger: true, hidden: !mine, onClick: () => onDelete(message, true) },
  ];

  return (
    <div className={clsx('group flex animate-msg-in', mine ? 'justify-end' : 'justify-start')} data-testid="message" data-mine={mine}>
      <div className={clsx('flex max-w-[85%] items-start gap-1 sm:max-w-[70%]', mine && 'flex-row-reverse')}>
        <div className={clsx('relative min-w-0 rounded-2xl px-3 py-2 shadow-sm', mine ? 'rounded-br-md bg-brand-600 text-white' : 'rounded-bl-md bg-white text-slate-800 dark:bg-slate-800 dark:text-slate-100', failed && 'ring-2 ring-red-400')}>
          {showSender && !mine && <p className={clsx('mb-0.5 text-xs font-semibold', avatarColor(message.sender.id).replace('bg-', 'text-'))}>{message.sender.name}</p>}

          {message.isDeleted ? (
            <p className="flex items-center gap-1.5 text-sm italic opacity-70"><Ban className="h-3.5 w-3.5" /> This message was deleted</p>
          ) : (
            <div className="space-y-1.5">
              {images.length > 0 && <div className={clsx('grid gap-1.5', images.length > 1 && 'grid-cols-2')}>{images.map((a, i) => <ImageAttachment key={a.url || a.name + i} attachment={a} onOpen={onOpenImage} />)}</div>}
              {files.map((a, i) => <FileAttachment key={a.url || a.name + i} attachment={a} mine={mine} />)}
              {message.text && <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{message.text}</p>}
            </div>
          )}

          <div className={clsx('mt-1 flex items-center justify-end gap-1 text-[11px]', mine ? 'text-white/70' : 'text-slate-400')}>
            {sending && <><Clock className="h-3 w-3" />{message.progress > 0 && message.progress < 100 ? `${message.progress}%` : 'Sending…'}</>}
            {failed && <span className="flex items-center gap-1 font-medium text-red-200"><AlertCircle className="h-3 w-3" />Not sent</span>}
            {!sending && !failed && formatTime(message.createdAt)}
          </div>

          {failed && (
            <div className="mt-1 border-t border-white/20 pt-1.5 text-xs">
              <p className="mb-1 text-red-100">{message.error}</p>
              <div className="flex gap-3">
                <button type="button" onClick={() => onRetry(message)} className="flex items-center gap-1 font-semibold hover:underline"><RotateCw className="h-3 w-3" />Retry</button>
                <button type="button" onClick={() => onDiscard(message)} className="flex items-center gap-1 font-semibold hover:underline"><X className="h-3 w-3" />Discard</button>
              </div>
            </div>
          )}
        </div>

        {!message.tempId && !message.isDeleted && (
          <Menu label="Message options" align={mine ? 'right' : 'left'} items={menuItems} className="mt-1 md:opacity-0 md:transition md:group-hover:opacity-100 md:focus-within:opacity-100"
            trigger={<span className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"><ChevronDown className="h-4 w-4" /></span>} />
        )}
      </div>
    </div>
  );
}
