/** The avatar of a row whose avatar columns are all null when the user has none. */
export function avatarFromColumns(
  id: string | null,
  width: number | null,
  height: number | null
): Image | null {
  if (id === null || width === null || height === null) return null;
  return { id, width, height };
}

/** An image of core-service's copy, which media-service keeps; its file is at `GET /images/{id}`. */
export type Image = { id: string; width: number; height: number };

export type User = { id: number; name: string };

export type UserWithAvatar = User & { avatar: Image | null };
