import type { z } from 'zod';
import type { boardTemplateSchema } from '@/lib/validations';

export type BoardTemplate = z.infer<typeof boardTemplateSchema>;

// The starting columns for each template. Used by the API (to create the columns)
// and by the "Create board" modal (to show what each template contains).
export const BOARD_TEMPLATES: Record<BoardTemplate, { name: string; columns: string[] }> = {
  blank: { name: 'Blank', columns: [] },
  kanban: { name: 'Kanban', columns: ['To Do', 'In Progress', 'Done'] },
  sprint: { name: 'Sprint', columns: ['Backlog', 'Sprint', 'In Review', 'Complete'] },
};
