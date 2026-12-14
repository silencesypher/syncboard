import { Zap } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function Logo({ size = 'md' }: { size?: 'sm' | 'md' }) {
  return (
    <span className="flex items-center gap-2">
      <span
        className={cn(
          'rounded-lg bg-gradient-to-br from-brand-500 to-cyan-500 flex items-center justify-center',
          size === 'md' ? 'w-8 h-8' : 'w-6 h-6 rounded-md'
        )}
      >
        <Zap className={cn('text-white', size === 'md' ? 'w-4 h-4' : 'w-3 h-3')} />
      </span>
      <span className={cn('font-bold', size === 'md' ? 'text-lg' : 'text-sm')}>SyncBoard</span>
    </span>
  );
}
