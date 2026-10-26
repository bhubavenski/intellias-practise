import { z } from 'zod';
import { emailSchema } from '../user/index.ts';

const MIN_PASSWORD_LENGTH = 8;

export const credentialsSchema = z.object({
  name: z.string().min(1),
  password: z.string().min(1),
});

export type Credentials = z.output<typeof credentialsSchema>;

/**
 * Only a new password has to follow these rules: signing in takes any password, so that accounts
 * made before them, like the demo readers', still sign in. The messages are shown to the user.
 */
const newPasswordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters`)
  // \p{L} is a letter in any alphabet, so a Cyrillic password counts too.
  .regex(/\p{L}/u, 'Add a letter')
  .regex(/\d/, 'Add a digit');

export const registrationSchema = credentialsSchema.extend({
  password: newPasswordSchema,
  email: emailSchema,
});
