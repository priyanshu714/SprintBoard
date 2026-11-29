import { z } from 'zod';
const oid = z.string().regex(/^[a-f\d]{24}$/i, 'invalid id');
const mut = z.string().max(64).optional(); // clientMutationId

export const registerSchema = z.object({ name: z.string().min(1).max(80), email: z.string().email(), password: z.string().min(6).max(100) });
export const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
export const boardCreateSchema = z.object({
  title: z.string().min(1).max(120), description: z.string().max(1000).optional(), sprintName: z.string().max(80).optional(),
  sprintDates: z.object({ start: z.coerce.date(), end: z.coerce.date() }).optional(),
});
export const listCreateSchema = z.object({ title: z.string().min(1).max(80), position: z.number(), wipLimit: z.number().int().min(1).optional(), clientMutationId: mut });
export const listMoveSchema = z.object({ position: z.number(), clientMutationId: mut });
export const cardCreateSchema = z.object({
  listId: oid, title: z.string().min(1).max(200), description: z.string().max(10000).optional(), position: z.number(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(), clientMutationId: mut,
});
export const cardUpdateSchema = z.object({
  title: z.string().min(1).max(200).optional(), description: z.string().max(10000).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(), labels: z.array(z.string()).optional(),
  assignees: z.array(oid).optional(), dueDate: z.coerce.date().nullable().optional(), clientMutationId: mut,
});
export const cardMoveSchema = z.object({ listId: oid, position: z.number(), clientMutationId: mut });
export const memberAddSchema = z.object({ email: z.string().email() });
export const commentSchema = z.object({ id: z.string().min(1).max(64), text: z.string().min(1).max(2000), clientMutationId: mut });
