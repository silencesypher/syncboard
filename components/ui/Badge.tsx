import { cn, getPriorityColor } from '@/lib/utils';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'secondary' | 'outline' | 'priority';
  priority?: string;
  className?: string;
}

export default function Badge({ children, variant = 'default', priority, className }: BadgeProps) {
  const variants = {
    default: 'bg-brand-500/20 text-brand-300 border-brand-500/30',
    secondary: 'bg-surface-700/50 text-surface-300 border-surface-600/50',
    outline: 'bg-transparent text-surface-400 border-surface-600/50',
    priority: priority
      ? getPriorityColor(priority)
      : 'bg-surface-700/50 text-surface-300 border-surface-600/50',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border',
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
