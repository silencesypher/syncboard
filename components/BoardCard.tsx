import Link from 'next/link';
import { Calendar, Layers } from 'lucide-react';
import { formatRelativeDate } from '@/lib/utils';
import Avatar from '@/components/ui/Avatar';
import type { Board } from '@/types';

const MAX_AVATARS = 4;

export default function BoardCard({ board }: { board: Board }) {
  // reduce() adds up the tasks of every column: 0 + col1 + col2 + ...
  const taskCount = board.columns.reduce((sum, col) => sum + col.tasks.length, 0);
  const extraMembers = board.members.length - MAX_AVATARS;

  return (
    <Link
      href={`/board/${board.id}`}
      className="block glass-card-hover p-5 rounded-xl group focus:outline-none focus:ring-2 focus:ring-brand-500/40"
    >
      <h3 className="font-semibold text-white group-hover:text-brand-300 transition-colors truncate">
        {board.title}
      </h3>
      {board.description && (
        <p className="text-sm text-surface-400 mt-1 line-clamp-2">{board.description}</p>
      )}

      <div className="flex items-center gap-4 text-xs text-surface-500 mt-3 mb-4">
        <span className="flex items-center gap-1">
          <Layers className="w-3 h-3" />
          {board.columns.length} {board.columns.length === 1 ? 'column' : 'columns'}
        </span>
        <span>
          {taskCount} {taskCount === 1 ? 'task' : 'tasks'}
        </span>
      </div>

      <div className="flex items-center justify-between">
        {/* -space-x-2 makes the avatars overlap; ring-2 draws a gap-coloured outline between them */}
        <div className="flex -space-x-2">
          {board.members.slice(0, MAX_AVATARS).map((member) => (
            <Avatar
              key={member.userId}
              name={member.user.name}
              image={member.user.image}
              size="xs"
              className="ring-2 ring-surface-900 rounded-full"
            />
          ))}
          {extraMembers > 0 && (
            <div className="w-6 h-6 rounded-full bg-surface-700 ring-2 ring-surface-900 flex items-center justify-center text-[10px] text-surface-400">
              +{extraMembers}
            </div>
          )}
        </div>

        <span className="text-xs text-surface-500 flex items-center gap-1">
          <Calendar className="w-3 h-3" />
          {formatRelativeDate(board.updatedAt)}
        </span>
      </div>
    </Link>
  );
}
