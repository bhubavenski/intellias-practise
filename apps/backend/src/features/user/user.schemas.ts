import type { Selectable } from 'kysely';
import z from 'zod';
import type { User as DbUser } from '../../db/generated/schema.generated.ts';
import type { Image } from '../image/index.ts';

export const userSchema = z.object({
  id: z.number(),
  name: z.string().min(1),
});

export interface User extends z.infer<typeof userSchema> {}

export type UserWithAvatar = User & { avatar: Image | null };

/** `password` is the bcrypt hash, never the plain password. */
export type UserWithPasswordHash = Pick<Selectable<DbUser>, 'id' | 'name' | 'password'>;

/** What the signed-in user sees of themselves: the email too, public or not. */
export interface Account extends User {
  email: string;
  emailIsPublic: boolean;
  avatar: Image | null;
}

/** 254 characters: the longest address that mail servers deliver to (RFC 5321). */
export const emailSchema = z.email().max(254);

export type CreateUser = Omit<User, 'id'> & { password: string; email: string };

export const passwordConfirmationSchema = z.object({
  password: z.string().min(1),
});

export const emailSettingSchema = z.object({
  email: emailSchema,
  isPublic: z.boolean(),
});

export type EmailSetting = z.output<typeof emailSettingSchema>;
