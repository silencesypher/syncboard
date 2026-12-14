import { create } from 'zustand';
import type { Board, Column, Task } from '@/types';

// ---------------------------------------------------------------------------
// Small pure helpers. They never change their input; they return new arrays.
// (React only notices a change when it gets a NEW object, so we never mutate.)
// ---------------------------------------------------------------------------

/** [A,B,C,D], move index 2 to index 0  ->  [C,A,B,D] */
function moveItem<T>(items: T[], from: number, to: number): T[] {
  const result = [...items];
  const [moved] = result.splice(from, 1);
  result.splice(to, 0, moved);
  return result;
}

/** Makes `order` match the position (0, 1, 2, ...), just like renumber() on the server. */
function withOrder<T extends { order: number }>(items: T[]): T[] {
  return items.map((item, index) => (item.order === index ? item : { ...item, order: index }));
}

// ---------------------------------------------------------------------------
// The store: the board currently on screen, plus every way it can change.
// Columns and their tasks are always kept sorted by `order`.
// The store only changes what's on SCREEN; components call the API.
// ---------------------------------------------------------------------------

interface BoardState {
  board: Board | null;
  setBoard: (board: Board | null) => void;

  addColumn: (column: Column) => void;
  renameColumn: (columnId: string, title: string) => void;
  removeColumn: (columnId: string) => void;
  moveColumn: (fromIndex: number, toIndex: number) => void;

  addTask: (task: Task) => void;
  updateTask: (task: Task) => void;
  removeTask: (taskId: string) => void;
  moveTask: (taskId: string, toColumnId: string, toIndex: number) => void;
}

export const useBoardStore = create<BoardState>((set) => {
  // Runs `change` on the current board (if there is one) and stores the result
  const updateBoard = (change: (board: Board) => Board) =>
    set((state) => (state.board ? { board: change(state.board) } : state));

  // Same, but for the columns array only
  const updateColumns = (change: (columns: Column[]) => Column[]) =>
    updateBoard((board) => ({ ...board, columns: change(board.columns) }));

  return {
    board: null,
    setBoard: (board) => set({ board }),

    // ---- Columns ----

    addColumn: (column) =>
      updateColumns((columns) =>
        columns.some((c) => c.id === column.id) ? columns : [...columns, { ...column, tasks: column.tasks ?? [] }]
      ),

    renameColumn: (columnId, title) =>
      updateColumns((columns) => columns.map((c) => (c.id === columnId ? { ...c, title } : c))),

    removeColumn: (columnId) =>
      updateColumns((columns) => withOrder(columns.filter((c) => c.id !== columnId))),

    moveColumn: (fromIndex, toIndex) =>
      updateColumns((columns) => withOrder(moveItem(columns, fromIndex, toIndex))),

    // ---- Tasks ----

    addTask: (task) =>
      updateColumns((columns) =>
        columns.map((c) =>
          // Skip if it's already there (matters later, when the same task also arrives in real time)
          c.id === task.columnId && !c.tasks.some((t) => t.id === task.id)
            ? { ...c, tasks: [...c.tasks, task] }
            : c
        )
      ),

    // Replaces the task with the server's version, keeping its place on the board
    updateTask: (task) =>
      updateColumns((columns) =>
        columns.map((c) => ({
          ...c,
          tasks: c.tasks.map((t) => (t.id === task.id ? { ...task, columnId: t.columnId, order: t.order } : t)),
        }))
      ),

    removeTask: (taskId) =>
      updateColumns((columns) =>
        columns.map((c) =>
          c.tasks.some((t) => t.id === taskId) ? { ...c, tasks: withOrder(c.tasks.filter((t) => t.id !== taskId)) } : c
        )
      ),

    moveTask: (taskId, toColumnId, toIndex) =>
      updateColumns((columns) => {
        const task = columns.flatMap((c) => c.tasks).find((t) => t.id === taskId);
        if (!task || !columns.some((c) => c.id === toColumnId)) return columns;

        return columns.map((c) => {
          // 1. take it out of wherever it is
          let tasks = c.tasks.filter((t) => t.id !== taskId);
          // 2. put it in at the new position
          if (c.id === toColumnId) {
            tasks = [...tasks];
            tasks.splice(toIndex, 0, { ...task, columnId: toColumnId });
          }
          // 3. renumber (only the columns that actually changed)
          return tasks.length === c.tasks.length && c.id !== toColumnId ? c : { ...c, tasks: withOrder(tasks) };
        });
      }),
  };
});
