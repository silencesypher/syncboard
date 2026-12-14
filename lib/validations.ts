import { z } from 'zod';

const boardFields = z.object({
  title: z.string().trim().min(1, 'Title is required').max(100, 'Title is too long'),
  description: z.string().trim().max(500, 'Description is too long').optional(),
});

// Which starting columns a new board gets (see BOARD_TEMPLATES in lib/boardTemplates.ts)
export const boardTemplateSchema = z.enum(['blank', 'kanban', 'sprint']);

// Creating: title, description and a template...
export const createBoardSchema = boardFields.extend({
  template: boardTemplateSchema.optional().default('kanban'),
});

// ...editing: only title/description, all optional. The template only matters at creation.
export const updateBoardSchema = boardFields.partial();

// ---- Columns ----

const columnTitle = z.string().trim().min(1, 'Title is required').max(50, 'Title is too long');

export const createColumnSchema = z.object({ title: columnTitle });

export const updateColumnSchema = z.object({ title: columnTitle });

// The new column order: ALL of the board's column ids, left to right
export const reorderColumnsSchema = z.object({
  columnIds: z.array(z.string()).min(1, 'columnIds is required'),
});

// ---- Tasks ----

const priority = z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']);

// Accepts "2026-12-31" or a full ISO date-time; rejects anything Date can't read
const dateString = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid date');

const labels = z
  .array(z.string().trim().min(1).max(30, 'Labels can be at most 30 characters'))
  .max(10, 'A task can have at most 10 labels');

export const createTaskSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200, 'Title is too long'),
  description: z.string().trim().max(2000, 'Description is too long').optional(),
  priority: priority.optional().default('MEDIUM'),
  columnId: z.string().min(1, 'Column is required'),
  assigneeId: z.string().optional(),
  labels: labels.optional().default([]),
  dueDate: dateString.optional(),
});

// Every field optional: send only what changes.
// `null` means "clear it" (e.g. remove the due date); leaving a field out means "don't touch it".
// `columnId` + `order` together move the task: order = its new position (0 = top) in that column.
export const updateTaskSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200, 'Title is too long').optional(),
  description: z.string().trim().max(2000, 'Description is too long').nullable().optional(),
  priority: priority.optional(),
  assigneeId: z.string().nullable().optional(),
  labels: labels.optional(),
  dueDate: dateString.nullable().optional(),
  columnId: z.string().optional(),
  order: z.number().int().min(0).optional(),
});

export const createMessageSchema = z.object({
  // trim() first, so a message of only spaces or newlines counts as empty
  content: z.string().trim().min(1, 'Message cannot be empty').max(2000, 'Message is too long (2000 characters max)'),
});

// ----- Members -----
const assignableRole = z.enum(['ADMIN', 'MEMBER'], {
  errorMap: () => ({ message: 'Role must be Admin or Member' }), // OWNER can't be given out
});

export const addMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  role: assignableRole.default('MEMBER'),
});

export const updateMemberSchema = z.object({ role: assignableRole });

export const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(50),
  email: z.string().email('Invalid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, 'Password must contain uppercase, lowercase, and number'),
});

export type CreateBoardInput = z.infer<typeof createBoardSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;