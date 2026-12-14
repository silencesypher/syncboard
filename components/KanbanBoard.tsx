'use client';

import { useState } from 'react';
import { DragDropContext, Droppable, type DropResult } from '@hello-pangea/dnd';
import { Plus } from 'lucide-react';
import Column from '@/components/Column';
import { sendJson } from '@/lib/sendJson';
import { useBoardStore } from '@/store/boardStore';
import type { Board, Column as ColumnType } from '@/types';

interface KanbanBoardProps {
  board: Board;
  canDeleteColumns: boolean;
  onOpenTask: (taskId: string) => void;
  onSyncError: (message: string) => void;
}

export default function KanbanBoard({ board, canDeleteColumns, onOpenTask, onSyncError }: KanbanBoardProps) {
  const moveTask = useBoardStore((s) => s.moveTask);
  const moveColumn = useBoardStore((s) => s.moveColumn);

  // Called once, when the user lets go of a card or a column.
  // `source` = where it came from, `destination` = where it was dropped (null = outside any list).
  const handleDragEnd = async ({ source, destination, draggableId, type }: DropResult) => {
    if (!destination) return;
    if (source.droppableId === destination.droppableId && source.index === destination.index) return;

    if (type === 'COLUMN') {
      // 1. Update the screen immediately, so the drop feels instant ("optimistic update")
      moveColumn(source.index, destination.index);
      // 2. Read the NEW order back out of the store and save it
      const columnIds = useBoardStore.getState().board?.columns.map((c) => c.id) ?? [];
      const result = await sendJson(`/api/boards/${board.id}/columns`, 'PUT', { columnIds });
      // 3. If the server refused, the page reloads the real board from the server
      if (!result.ok) onSyncError(result.error);
      return;
    }

    // A task: same three steps
    moveTask(draggableId, destination.droppableId, destination.index);
    const result = await sendJson(`/api/boards/${board.id}/tasks/${draggableId}`, 'PUT', {
      columnId: destination.droppableId,
      order: destination.index,
    });
    if (!result.ok) onSyncError(result.error);
  };

  return (
    // DragDropContext wraps everything that can be dragged or dropped onto
    <DragDropContext onDragEnd={handleDragEnd}>
      {/* The board itself is a horizontal drop zone for columns */}
      <Droppable droppableId="board" type="COLUMN" direction="horizontal">
        {(provided) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            // The ONE scroll area for the whole board (the library supports only one scroll parent)
            className="h-full overflow-auto p-6 flex items-start"
          >
            {board.columns.map((column, index) => (
              <Column
                key={column.id}
                column={column}
                index={index}
                boardId={board.id}
                canDelete={canDeleteColumns}
                onOpenTask={onOpenTask}
                onSyncError={onSyncError}
              />
            ))}
            {provided.placeholder}
            <AddColumn boardId={board.id} />
          </div>
        )}
      </Droppable>
    </DragDropContext>
  );
}

function AddColumn({ boardId }: { boardId: string }) {
  const addColumn = useBoardStore((s) => s.addColumn);
  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const close = () => {
    setIsAdding(false);
    setTitle('');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isSubmitting) return;

    setIsSubmitting(true);
    const result = await sendJson<ColumnType>(`/api/boards/${boardId}/columns`, 'POST', { title });
    setIsSubmitting(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }
    addColumn(result.data);
    close();
  };

  if (!isAdding) {
    return (
      <button
        onClick={() => setIsAdding(true)}
        className="w-72 flex-shrink-0 flex items-center justify-center gap-2 p-4 rounded-2xl border-2 border-dashed border-surface-700/50 text-sm font-medium text-surface-500 hover:text-surface-200 hover:border-surface-600 transition-colors"
      >
        <Plus className="w-4 h-4" /> Add column
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="w-72 flex-shrink-0 p-3 space-y-2 rounded-2xl border border-surface-800/70 bg-surface-900/70">
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && close()}
        placeholder="Column title..."
        aria-label="New column title"
        maxLength={50}
        autoFocus
        className="w-full bg-surface-800/70 border border-surface-700/50 rounded-lg px-3 py-2 text-sm placeholder:text-surface-500 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
      />
      {error && (
        <p role="alert" className="text-xs text-red-400">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={!title.trim() || isSubmitting}
          className="flex-1 bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white text-sm py-1.5 rounded-lg transition-colors"
        >
          {isSubmitting ? 'Adding...' : 'Add column'}
        </button>
        <button
          type="button"
          onClick={close}
          className="flex-1 bg-surface-800 hover:bg-surface-700 text-surface-300 text-sm py-1.5 rounded-lg transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
