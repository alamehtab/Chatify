import clsx from 'clsx';
import { Users } from 'lucide-react';
import { avatarColor, initials } from '../../lib/format';

const sizes = { xs: 'h-6 w-6 text-[10px]', sm: 'h-8 w-8 text-xs', md: 'h-11 w-11 text-sm', lg: 'h-14 w-14 text-base', xl: 'h-20 w-20 text-xl' };

export default function Avatar({ name, seed, group = false, size = 'md', className }) {
  return (
    <div
      aria-hidden="true"
      className={clsx('flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white', group ? 'bg-gradient-to-br from-brand-500 to-violet-600' : avatarColor(seed || name), sizes[size], className)}
    >
      {group ? <Users className="h-1/2 w-1/2" /> : initials(name)}
    </div>
  );
}
