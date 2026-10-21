import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { errAsync, okAsync } from "neverthrow";
import { MemoryRouter } from "react-router";
import { QueryProvider } from "~/api/query-provider";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { Book, Post } from "~/api/generated";
import { notify } from "~/components/notify";
import { removePost } from "~/features/post/post.data";
import { fetchUserPosts } from "../profile-posts.data";
import { ProfilePosts } from "../profile-posts";

vi.mock("~/features/auth/auth.data");
vi.mock("../profile-posts.data");
vi.mock("~/components/notify");
vi.mock("~/features/post/post.data");

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const cleanCode: Book = {
  openLibraryKey: "OL17618370W",
  title: "Clean Code",
  authorNames: ["Robert C. Martin"],
  firstPublishYear: 2008,
  coverUrl: null,
  area: "architecture",
};

function makePost(overrides: Partial<Post> = {}): Post {
  return {
    id: 101,
    author: { id: 7, name: "ivan", avatar: null },
    visibility: "public",
    title: "Finished Clean Code",
    summary: null,
    body: "The chapter on names changed how I review code.",
    coverImage: null,
    book: null,
    tags: [],
    likeCount: 0,
    commentCount: 0,
    likedByMe: false,
    isRepost: false,
    repostOf: null,
    repostCount: 0,
    createdAt: "2026-10-19T10:00:00.000Z",
    updatedAt: "2026-10-19T10:00:00.000Z",
    ...overrides,
  };
}

function renderPosts({ isOwnProfile = false } = {}) {
  render(
    <MemoryRouter>
      <QueryProvider>
        <ProfilePosts
          userId={7}
          noPostsText="The posts you write will show here."
          isOwnProfile={isOwnProfile}
        />
      </QueryProvider>
    </MemoryRouter>,
  );
}

describe("ProfilePosts", () => {
  test("links a post's title to its page", async () => {
    vi.mocked(fetchUserPosts).mockReturnValue(okAsync([makePost({ id: 101 })]));

    renderPosts();

    const titleLink = await screen.findByRole("link", {
      name: "Finished Clean Code",
    });
    expect(titleLink.getAttribute("href")).toBe("/posts/101");
  });

  test("links the text of a post without a title to its page", async () => {
    vi.mocked(fetchUserPosts).mockReturnValue(
      okAsync([makePost({ id: 103, title: null })]),
    );

    renderPosts();

    const textLink = await screen.findByRole("link", {
      name: "The chapter on names changed how I review code.",
    });
    expect(textLink.getAttribute("href")).toBe("/posts/103");
  });

  test("shows each post's title, with a link to its book's page", async () => {
    vi.mocked(fetchUserPosts).mockReturnValue(
      okAsync([
        makePost({ book: cleanCode }),
        makePost({ id: 102, title: "Started Dune" }),
      ]),
    );

    renderPosts();

    await screen.findByRole("heading", { name: "Finished Clean Code" });
    screen.getByRole("heading", { name: "Started Dune" });
    const bookLink = screen.getByRole("link", { name: "Clean Code" });
    expect(bookLink.getAttribute("href")).toBe("/books/OL17618370W");
    expect(fetchUserPosts).toHaveBeenCalledExactlyOnceWith(7);
  });

  test("shows the summary under the title, and the body for a post without a summary", async () => {
    vi.mocked(fetchUserPosts).mockReturnValue(
      okAsync([
        makePost({ summary: "On names" }),
        makePost({ id: 102, title: "Started Dune", body: "Slow at first." }),
      ]),
    );

    renderPosts();

    await screen.findByText("On names");
    screen.getByText("Slow at first.");
    expect(
      screen.queryByText("The chapter on names changed how I review code."),
    ).toBeNull();
  });

  test("shows a body without its Markdown for a post without a summary", async () => {
    vi.mocked(fetchUserPosts).mockReturnValue(
      okAsync([makePost({ body: "## Slow at first\n\nThen **hard** to put down." })]),
    );

    renderPosts();

    const preview = await screen.findByText("Slow at first Then hard to put down.");
    expect(preview.querySelector("h2, strong")).toBeNull();
  });

  test("marks a post for its author's followers with Followers, and leaves a public one unmarked", async () => {
    vi.mocked(fetchUserPosts).mockReturnValue(
      okAsync([
        makePost({ visibility: "followers" }),
        makePost({ id: 102, title: "Started Dune" }),
      ]),
    );

    renderPosts();

    const [forFollowers, forEveryone] = await screen.findAllByRole("article");
    within(forFollowers!).getByText("Followers");
    expect(within(forEveryone!).queryByText("Everyone")).toBeNull();
  });

  describe("the … menu", () => {
    const menuButtonName = "More actions for your post";

    test("links Edit to the post's editor on the user's own profile", async () => {
      vi.mocked(fetchUserPosts).mockReturnValue(okAsync([makePost({ id: 101 })]));
      renderPosts({ isOwnProfile: true });

      await userEvent.click(await screen.findByRole("button", { name: menuButtonName }));

      const edit = screen.getByRole("menuitem", { name: "Edit" });
      expect(edit.getAttribute("href")).toBe("/posts/101/edit");
      screen.getByRole("menuitem", { name: "Delete" });
    });

    test("offers only Delete for a repost", async () => {
      const original = makePost({ id: 90, title: "Read this" });
      vi.mocked(fetchUserPosts).mockReturnValue(
        okAsync([makePost({ title: null, isRepost: true, repostOf: original })]),
      );
      renderPosts({ isOwnProfile: true });

      await userEvent.click(await screen.findByRole("button", { name: menuButtonName }));

      screen.getByRole("menuitem", { name: "Delete" });
      expect(screen.queryByRole("menuitem", { name: "Edit" })).toBeNull();
    });

    test("isn't on another reader's profile", async () => {
      vi.mocked(fetchUserPosts).mockReturnValue(okAsync([makePost()]));
      renderPosts();

      await screen.findByRole("heading", { name: "Finished Clean Code" });
      expect(screen.queryByRole("button", { name: menuButtonName })).toBeNull();
    });

    test("deletes a post once it's confirmed, and leaves it out of the list", async () => {
      vi.mocked(fetchUserPosts).mockReturnValue(
        okAsync([makePost({ id: 101 }), makePost({ id: 102, title: "Started Dune" })]),
      );
      vi.mocked(removePost).mockReturnValue(okAsync(undefined));
      renderPosts({ isOwnProfile: true });
      await screen.findByRole("heading", { name: "Finished Clean Code" });

      const [firstMenu] = screen.getAllByRole("button", { name: menuButtonName });
      await userEvent.click(firstMenu!);
      await userEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
      const dialog = await screen.findByRole("dialog", { name: "Delete this post?" });
      await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

      await waitFor(() =>
        expect(screen.queryByRole("heading", { name: "Finished Clean Code" })).toBeNull(),
      );
      screen.getByRole("heading", { name: "Started Dune" });
      expect(removePost).toHaveBeenCalledExactlyOnceWith(101);
    });
  });

  test("shows the reposted post's title and book for a repost", async () => {
    const original = makePost({ id: 90, title: "Read this", book: cleanCode });
    vi.mocked(fetchUserPosts).mockReturnValue(
      okAsync([makePost({ title: null, isRepost: true, repostOf: original })]),
    );

    renderPosts();

    await screen.findByRole("heading", { name: "Read this" });
    screen.getByRole("link", { name: "Clean Code" });
  });

  test("shows No posts yet, with the text it gets, for a user without posts", async () => {
    vi.mocked(fetchUserPosts).mockReturnValue(okAsync([]));

    renderPosts();

    await screen.findByText("No posts yet");
    screen.getByText("The posts you write will show here.");
  });

  test("notifies that something went wrong when the API answers INTERNAL_ERROR", async () => {
    vi.mocked(fetchUserPosts).mockReturnValue(
      errAsync({ code: "INTERNAL_ERROR", message: "Internal error" }),
    );

    renderPosts();

    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledExactlyOnceWith(
        "Something went wrong. Please try again.",
      ),
    );
  });
});
