import { create } from 'zustand';
import type { Board, BoardMemberWithUser, Column, Role, Task } from '@/types';
import type { BoardEvent } from '@/types/socket';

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
  setColumnOrder: (columnIds: string[]) => void;

  addTask: (task: Task) => void;
  updateTask: (task: Task) => void;
  removeTask: (taskId: string) => void;
  moveTask: (taskId: string, toColumnId: string, toIndex: number) => void;

  /** Applies a change made by someone else (it arrived over the live connection) */
  addMember: (member: BoardMemberWithUser) => void;
  setMemberRole: (userId: string, role: Role) => void;
  removeMember: (userId: string) => void;
  applyEvent: (event: BoardEvent) => void;
}

export const useBoardStore = create<BoardState>((set, get) => {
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

    // Puts the columns in the order of `columnIds` (any column not in the list goes last)
    setColumnOrder: (columnIds) =>
      updateColumns((columns) => {
        const position = (id: string) => {
          const index = columnIds.indexOf(id);
          return index === -1 ? Infinity : index;
        };
        return withOrder([...columns].sort((a, b) => position(a.id) - position(b.id)));
      }),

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

    // ---- Members ----

    addMember: (member) =>
      updateBoard((board) =>
        board.members.some((m) => m.userId === member.userId) ? board : { ...board, members: [...board.members, member] }
      ),

    setMemberRole: (userId, role) =>
      updateBoard((board) => ({
        ...board,
        members: board.members.map((m) => (m.userId === userId ? { ...m, role } : m)),
      })),

    // Same as the server: their tasks on this board become unassigned
    removeMember: (userId) =>
      updateBoard((board) => ({
        ...board,
        members: board.members.filter((m) => m.userId !== userId),
        columns: board.columns.map((c) =>
          c.tasks.some((t) => t.assigneeId === userId)
            ? { ...c, tasks: c.tasks.map((t) => (t.assigneeId === userId ? { ...t, assigneeId: null, assignee: null } : t)) }
            : c
        ),
      })),

    // ---- Live updates ----
    // Every remote change is translated into one of the actions above, so there is
    // exactly ONE place that knows how each kind of change affects the board.
    // All of these are safe to apply twice ("idempotent"): adding an existing task
    // does nothing, moving a task to where it already is changes nothing, etc.
    applyEvent: (event) => {
      const store = get();

      switch (event.type) {
        case 'board:updated':
          return updateBoard((board) => ({ ...board, title: event.title, description: event.description }));
        case 'board:deleted':
          return; // the page handles this one (it shows a message instead of the board)
        case 'column:created':
          return store.addColumn(event.column);
        case 'column:renamed':
          return store.renameColumn(event.columnId, event.title);
        case 'columns:reordered':
          return store.setColumnOrder(event.columnIds);
        case 'column:deleted':
          return store.removeColumn(event.columnId);
        case 'task:created':
          return store.addTask(event.task);
        case 'task:updated': {
          const { task } = event;
          const exists = store.board?.columns.some((c) => c.tasks.some((t) => t.id === task.id));
          if (!exists) store.addTask(task);
          store.moveTask(task.id, task.columnId, task.order); // its (possibly new) place
          return store.updateTask(task); // its (possibly new) fields
        }
        case 'task:deleted':
          return store.removeTask(event.taskId);
        case 'message:created':
          return; // chat messages aren't board state: the chat (useChat) handles them
        case 'member:added':
          return store.addMember(event.member);
        case 'member:updated':
          return store.setMemberRole(event.userId, event.role);
        case 'member:removed':
          return store.removeMember(event.userId);
        default: {
          // "Exhaustiveness check": if a new event type is added to BoardEvent and
          // not handled above, `event` is no longer `never` here -> TypeScript error.
          const unhandled: never = event;
          return unhandled;
        }
      }
    },
  };
});
