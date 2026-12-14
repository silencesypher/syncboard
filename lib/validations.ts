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

export const createColumnSchema = z.object({
  title: z.string().min(1, 'Title is required').max(50, 'Title is too long'),
});

const priority = z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']);

export const createTaskSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title is too long'),
  description: z.string().max(2000, 'Description is too long').optional(),
  priority: priority.optional().default('MEDIUM'),
  columnId: z.string().min(1, 'Column is required'),
  assigneeId: z.string().optional(),
  labels: z.array(z.string()).optional().default([]),
  dueDate: z.string().optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional().nullable(),
  priority: priority.optional(),
  columnId: z.string().optional(),
  order: z.number().int().min(0).optional(),
  assigneeId: z.string().optional().nullable(),
  labels: z.array(z.string()).optional(),
  dueDate: z.string().optional().nullable(),
});

export const createMessageSchema = z.object({
  content: z.string().min(1, 'Message cannot be empty').max(2000, 'Message is too long'),
});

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