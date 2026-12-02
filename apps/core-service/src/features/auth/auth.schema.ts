import { z } from 'zod';
import { emailSchema } from '../user/index.ts';

const MAX_NAME_LENGTH = 50;

const MIN_PASSWORD_LENGTH = 8;

export const credentialsSchema = z.object({
  name: z.string().min(1),
  password: z.string().min(1),
});

const newNameSchema = z
  .string()
  .min(1, 'Enter a name')
  .max(MAX_NAME_LENGTH, `Use up to ${MAX_NAME_LENGTH} letters`)
  // \p{L} is a letter in any alphabet. With `*`, an empty name gets only the `min` message.
  .regex(/^\p{L}*$/u, 'Use only letters, without spaces, digits or symbols');

const newPasswordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters`)
  // \p{L} is a letter in any alphabet, so a Cyrillic password counts too.
  .regex(/\p{L}/u, 'Add a letter')
  .regex(/\d/, 'Add a digit');

/**
 * Only a new account has to follow the name and password rules: signing in takes any name and
 * password, so that accounts made before the rules still sign in. The messages are shown to the user.
 */
export const registrationSchema = credentialsSchema.extend({
  name: newNameSchema,
  password: newPasswordSchema,
  email: emailSchema,
});

export type Credentials = z.output<typeof credentialsSchema>;
