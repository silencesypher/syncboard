'use client';

import { useCallback, useRef, useState } from 'react';
import { Draggable, Droppable } from '@hello-pangea/dnd';
import { GripVertical, MoreHorizontal, Pencil, Plus, Trash2, X } from 'lucide-react';
import TaskCard from '@/components/TaskCard';
import { useDismiss } from '@/hooks/useDismiss';
import { sendJson } from '@/lib/sendJson';
import { cn, generateColor } from '@/lib/utils';
import { useBoardStore } from '@/store/boardStore';
import type { Column as ColumnType, Task } from '@/types';

interface ColumnProps {
  column: ColumnType;
  index: number;
  boardId: string;
  canDelete: boolean; // only ADMIN/OWNER (the API checks this too)
  onOpenTask: (taskId: string) => void;
  onSyncError: (message: string) => void;
}

export default function Column({ column, index, boardId, canDelete, onOpenTask, onSyncError }: ColumnProps) {
  // Picking single actions out of the store ("selectors"): this component then
  // only re-renders when what it selected changes, not on every store change.
  const renameColumn = useBoardStore((s) => s.renameColumn);
  const removeColumn = useBoardStore((s) => s.removeColumn);
  const addTask = useBoardStore((s) => s.addTask);

  // ---- Column menu (rename / delete) ----
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    setConfirmingDelete(false);
  }, []);
  useDismiss(menuRef, menuOpen, closeMenu);

  // ---- Renaming ----
  const [isRenaming, setIsRenaming] = useState(false);
  const [draftTitle, setDraftTitle] = useState(column.title);
  const cancelRename = useRef(false);

  const startRename = () => {
    closeMenu();
    setDraftTitle(column.title);
    setIsRenaming(true);
  };

  const finishRename = async () => {
    setIsRenaming(false);
    const title = draftTitle.trim();
    if (cancelRename.current || !title || title === column.title) {
      cancelRename.current = false;
      return;
    }
    renameColumn(column.id, title); // show it right away ("optimistic update")...
    const result = await sendJson(`/api/boards/${boardId}/columns/${column.id}`, 'PUT', { title });
    if (!result.ok) onSyncError(result.error); // ...and undo it if the server says no
  };

  // ---- Deleting (waits for the server: it's destructive, so no optimism) ----
  const deleteColumn = async () => {
    closeMenu();
    const result = await sendJson(`/api/boards/${boardId}/columns/${column.id}`, 'DELETE');
    if (result.ok) removeColumn(column.id);
    else onSyncError(result.error);
  };

  // ---- Adding tasks (waits for the server, which gives the new task its id) ----
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [addError, setAddError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title || isSubmitting) return;

    setIsSubmitting(true);
    setAddError('');
    const result = await sendJson<Task>(`/api/boards/${boardId}/tasks`, 'POST', { title, columnId: column.id });
    setIsSubmitting(false);

    if (!result.ok) {
      setAddError(result.error);
      return;
    }
    addTask(result.data);
    setNewTitle(''); // the form stays open, so you can type the next task straight away
  };

  const closeAddForm = () => {
    setIsAdding(false);
    setNewTitle('');
    setAddError('');
  };

  return (
    <Draggable draggableId={column.id} index={index}>
      {(provided, snapshot) => (
        <section
          ref={provided.innerRef}
          {...provided.draggableProps}
          aria-label={`${column.title} column`}
          className={cn(
            'mr-4 w-72 flex-shrink-0 rounded-2xl border border-surface-800/70 bg-surface-900/70 flex flex-col',
            snapshot.isDragging && 'border-brand-500/40 shadow-2xl shadow-black/50'
          )}
        >
          {/* ---- Header ---- */}
          <div className="flex items-center gap-2 px-3 pt-3 pb-2">
            {/* Only this grip moves the column, so clicks on the title/menu still work normally */}
            <div
              {...provided.dragHandleProps}
              aria-label={`Move the ${column.title} column`}
              className="p-1 -ml-1 rounded text-surface-600 hover:text-surface-300 cursor-grab focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60"
            >
              <GripVertical className="w-4 h-4" />
            </div>
            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: generateColor(column.id) }} />

            {isRenaming ? (
              <input
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onBlur={finishRename}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur(); // blur -> finishRename saves
                  if (e.key === 'Escape') {
                    cancelRename.current = true; // blur -> finishRename sees this and skips saving
                    e.currentTarget.blur();
                  }
                }}
                maxLength={50}
                aria-label="Column title"
                autoFocus
                className="flex-1 min-w-0 bg-surface-800 rounded px-1.5 py-0.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500/40"
              />
            ) : (
              <h3 className="flex-1 min-w-0 truncate text-sm font-semibold text-surface-200" onDoubleClick={startRename}>
                {column.title}
              </h3>
            )}

            <span className="text-xs text-surface-500 bg-surface-800/60 px-1.5 py-0.5 rounded">{column.tasks.length}</span>

            <div className="relative" ref={menuRef}>
              <button
                onClick={() => (menuOpen ? closeMenu() : setMenuOpen(true))}
                aria-label={`Options for the ${column.title} column`}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className="p-1 rounded hover:bg-surface-700/50 text-surface-500 hover:text-surface-200 transition-colors"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1 w-56 z-20 bg-surface-900 border border-surface-700/50 rounded-xl overflow-hidden shadow-xl shadow-black/40"
                >
                  {confirmingDelete ? (
                    <div className="p-3 space-y-3">
                      <p className="text-sm text-surface-200">
                        Delete this column
                        {column.tasks.length > 0 &&
                          ` and its ${column.tasks.length} ${column.tasks.length === 1 ? 'task' : 'tasks'}`}
                        ? This can&apos;t be undone.
                      </p>
                      <div className="flex gap-2">
                        <button
                          role="menuitem"
                          onClick={deleteColumn}
                          className="flex-1 bg-red-600 hover:bg-red-500 text-white text-xs font-medium py-1.5 rounded-lg"
                        >
                          Delete
                        </button>
                        <button
                          role="menuitem"
                          onClick={() => setConfirmingDelete(false)}
                          className="flex-1 bg-surface-800 hover:bg-surface-700 text-surface-200 text-xs font-medium py-1.5 rounded-lg"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button role="menuitem" onClick={startRename} className={menuItemClass}>
                        <Pencil className="w-4 h-4" /> Rename
                      </button>
                      {canDelete && (
                        <button
                          role="menuitem"
                          onClick={() => setConfirmingDelete(true)}
                          className={cn(menuItemClass, 'text-red-400 hover:bg-red-500/10')}
                        >
                          <Trash2 className="w-4 h-4" /> Delete column
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ---- Tasks: a drop zone for task cards ---- */}
          <Droppable droppableId={column.id} type="TASK">
            {(dropProvided, dropSnapshot) => (
              <div
                ref={dropProvided.innerRef}
                {...dropProvided.droppableProps}
                className={cn(
                  'mx-2 px-0.5 pt-0.5 min-h-[3rem] rounded-lg transition-colors',
                  dropSnapshot.isDraggingOver && 'bg-brand-500/5'
                )}
              >
                {column.tasks.map((task, taskIndex) => (
                  <TaskCard key={task.id} task={task} index={taskIndex} onOpen={onOpenTask} />
                ))}
                {/* Keeps space open while a card is dragged over this column */}
                {dropProvided.placeholder}
              </div>
            )}
          </Droppable>

          {/* ---- Add a task ---- */}
          <div className="p-2">
            {isAdding ? (
              <form onSubmit={handleAddTask} className="space-y-2">
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  onKeyDown={(e) => e.key === 'Escape' && closeAddForm()}
                  placeholder="Task title..."
                  aria-label={`New task title for ${column.title}`}
                  maxLength={200}
                  autoFocus
                  className="w-full bg-surface-800/70 border border-surface-700/50 rounded-lg px-3 py-2 text-sm placeholder:text-surface-500 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                />
                {addError && (
                  <p role="alert" className="text-xs text-red-400">
                    {addError}
                  </p>
                )}
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={!newTitle.trim() || isSubmitting}
                    className="flex-1 bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white text-sm py-1.5 rounded-lg transition-colors"
                  >
                    {isSubmitting ? 'Adding...' : 'Add task'}
                  </button>
                  <button
                    type="button"
                    onClick={closeAddForm}
                    aria-label="Cancel adding a task"
                    className="px-2.5 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-lg transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </form>
            ) : (
              <button
                onClick={() => setIsAdding(true)}
                className="w-full flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm text-surface-500 hover:text-surface-200 hover:bg-surface-800/50 transition-colors"
              >
                <Plus className="w-4 h-4" /> Add task
              </button>
            )}
          </div>
        </section>
      )}
    </Draggable>
  );
}

const menuItemClass =
  'w-full flex items-center gap-2.5 px-3 py-2 text-sm text-surface-200 hover:bg-surface-800 transition-colors';
