import { cn, getInitials, generateColor } from '@/lib/utils';

interface AvatarProps {
  name: string | null | undefined;
  image?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showOnlineIndicator?: boolean;
  className?: string;
}

const sizeClasses = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
};

export default function Avatar({
  name,
  image,
  size = 'md',
  showOnlineIndicator = false,
  className,
}: AvatarProps) {
  return (
    <div className={cn('relative flex-shrink-0', className)}>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt={name || 'User avatar'}
          className={cn('rounded-full object-cover', sizeClasses[size])}
        />
      ) : (
        <div
          className={cn(
            'rounded-full flex items-center justify-center font-semibold text-white',
            sizeClasses[size]
          )}
          style={{ backgroundColor: generateColor(name || 'default') }}
        >
          {getInitials(name)}
        </div>
      )}

      {showOnlineIndicator && (
        <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 rounded-full border-2 border-surface-950">
          <span className="block w-full h-full bg-green-500 rounded-full animate-ping opacity-75" />
        </span>
      )}
    </div>
  );
}
