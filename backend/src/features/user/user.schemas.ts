import z from 'zod';

export const userSchema = z.object({
  id: z.number(),
  name: z.string().min(1),
});

export interface User extends z.infer<typeof userSchema> {}

/** `password` is the bcrypt hash, never the plain password. */
export interface UserWithPasswordHash extends User {
  password: string;
}

export type CreateUser = Omit<User, 'id'> & { password: string };

export const passwordConfirmationSchema = z.object({
  password: z.string().min(1),
});
