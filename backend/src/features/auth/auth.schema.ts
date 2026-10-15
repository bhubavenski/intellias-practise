import { z } from 'zod';
import { emailSchema } from '../user/index.ts';

export const credentialsSchema = z.object({
  name: z.string().min(1),
  password: z.string().min(1),
});

export type Credentials = z.output<typeof credentialsSchema>;

export const registrationSchema = credentialsSchema.extend({ email: emailSchema });
