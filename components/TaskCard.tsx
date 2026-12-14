'use client';

import { Draggable } from '@hello-pangea/dnd';
import { AlignLeft, Calendar } from 'lucide-react';
import Avatar from '@/components/ui/Avatar';
import Badge from '@/components/ui/Badge';
import { cn, formatDate } from '@/lib/utils';
import type { Task } from '@/types';

interface TaskCardProps {
  task: Task;
  index: number; // its position in the column, which the drag library needs
  onOpen: (taskId: string) => void;
}

const priorityLabels = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High', URGENT: 'Urgent' };

export default function TaskCard({ task, index, onOpen }: TaskCardProps) {
  // A due date is a calendar day, not a moment in time, so we only use "2026-12-31"
  // (the first 10 characters). Otherwise time zones could show it one day off.
  const dueDay = task.dueDate?.slice(0, 10) ?? null;
  const today = new Date().toLocaleDateString('en-CA'); // "YYYY-MM-DD" in the user's time zone
  const isOverdue = dueDay !== null && dueDay < today; // these strings sort like dates

  return (
    <Draggable draggableId={task.id} index={index}>
      {(provided, snapshot) => (
        // The library gives us props to spread: draggableProps on the element that moves,
        // dragHandleProps on the part you grab (here: the whole card).
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          onClick={() => onOpen(task.id)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onOpen(task.id); // Space is the library's "pick up" key
          }}
          className={cn(
            // mb-2 instead of gap/space-y on the parent: the drag library measures margins, not gaps
            'mb-2 rounded-xl border border-surface-700/50 bg-surface-800/70 p-3 cursor-pointer',
            'hover:border-surface-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60',
            snapshot.isDragging && 'border-brand-500/50 shadow-2xl shadow-black/50'
          )}
        >
          {task.labels.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-2">
              {task.labels.slice(0, 3).map((label) => (
                <span key={label} className="text-[10px] px-1.5 py-0.5 rounded bg-brand-500/20 text-brand-300">
                  {label}
                </span>
              ))}
              {task.labels.length > 3 && (
                <span className="text-[10px] text-surface-500">+{task.labels.length - 3}</span>
              )}
            </div>
          )}

          <h4 className="text-sm font-medium text-surface-100 break-words">{task.title}</h4>

          <div className="flex items-center justify-between gap-2 mt-3">
            <div className="flex items-center gap-2 min-w-0">
              <Badge variant="priority" priority={task.priority} className="text-[10px]">
                {priorityLabels[task.priority]}
              </Badge>
              {dueDay && (
                <span
                  className={cn('flex items-center gap-1 text-[10px]', isOverdue ? 'text-red-400' : 'text-surface-400')}
                  title={isOverdue ? 'Overdue' : 'Due date'}
                >
                  <Calendar className="w-3 h-3" />
                  {formatDate(`${dueDay}T00:00:00`)}
                </span>
              )}
              {task.description && (
                <AlignLeft className="w-3 h-3 text-surface-500" aria-label="Has a description" />
              )}
            </div>
            {task.assignee && <Avatar name={task.assignee.name} image={task.assignee.image} size="xs" />}
          </div>
        </div>
      )}
    </Draggable>
  );
}
