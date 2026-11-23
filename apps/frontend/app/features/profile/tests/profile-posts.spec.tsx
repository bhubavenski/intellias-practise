import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { errAsync, okAsync } from "neverthrow";
import { useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Book, BookDetails, Image, Post } from "~/api/generated";
import { notify } from "~/components/notify";
import { fetchBook } from "~/features/book/book.data";
import { NO_RATINGS } from "~/features/book/tests/no-ratings";
import { findTags } from "~/features/catalog/catalog.data";
import { removePost } from "~/features/post/post.data";
import { renderWithSession } from "~/tests/render-with-session";
import { fakeSignedIn } from "~/tests/session";
import { fetchUserPostCounts, fetchUserPosts } from "../profile-posts.data";
import { ProfilePosts } from "../profile-posts";

vi.mock("~/features/auth/auth.data");
vi.mock("../profile-posts.data");
vi.mock("~/components/notify");
vi.mock("~/features/post/post.data");
vi.mock("~/features/catalog/catalog.data");
vi.mock("~/features/book/book.data");

beforeEach(() => {
  fakeSignedIn();
  vi.mocked(fetchUserPostCounts).mockReturnValue(okAsync({ tags: [], books: [] }));
});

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

const codeOnScreen: Image = {
  id: "3f6b2c1d-8e4a-4b7c-9d2e-1a5f6c7b8d9e",
  width: 1600,
  height: 1067,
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

function CurrentSearch() {
  const { search } = useLocation();

  return <p>Search: {search}</p>;
}

function renderPosts({ isOwnProfile = false, url = "/profile" } = {}) {
  return renderWithSession(
    <>
      <ProfilePosts
        userId={7}
        noPostsText="The posts you write will show here."
        isOwnProfile={isOwnProfile}
      />
      <CurrentSearch />
    </>,
    url,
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
    expect(fetchUserPosts).toHaveBeenCalledExactlyOnceWith(7, {});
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

  test("shows a post's cover", async () => {
    vi.mocked(fetchUserPosts).mockReturnValue(
      okAsync([makePost({ coverImage: codeOnScreen })]),
    );

    const { container } = renderPosts();

    await screen.findByRole("heading", { name: "Finished Clean Code" });
    const cover = container.querySelector("img");
    expect(cover?.getAttribute("src")).toBe(
      `http://localhost:3000/images/${codeOnScreen.id}`,
    );
  });

  test("shows no image for a post without a cover", async () => {
    vi.mocked(fetchUserPosts).mockReturnValue(
      okAsync([makePost({ coverImage: null })]),
    );

    const { container } = renderPosts();

    await screen.findByRole("heading", { name: "Finished Clean Code" });
    expect(container.querySelector("img")).toBeNull();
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

  describe("filters", () => {
    const cleanCodeDetails: BookDetails = {
      ...cleanCode,
      tags: [],
      ratingSummary: NO_RATINGS,
      myReview: null,
    };
    const testing = { id: 5, name: "Testing" };
    const java = { id: 8, name: "Java" };

    test("offers the tags of the posts with how many posts each would list, and adds the chosen one", async () => {
      vi.mocked(fetchUserPosts).mockReturnValue(okAsync([makePost()]));
      vi.mocked(fetchUserPostCounts).mockReturnValue(
        okAsync({
          tags: [
            { tag: testing, postCount: 3 },
            { tag: java, postCount: 1 },
          ],
          books: [],
        }),
      );
      renderPosts({ url: "/profile?tab=posts" });

      await userEvent.click(await screen.findByRole("combobox", { name: "Add a tag" }));
      const options = await screen.findAllByRole("option");
      expect(options.map((option) => option.textContent)).toEqual(["Testing3", "Java1"]);
      await userEvent.click(options[0]!);

      await screen.findByText("Search: ?tab=posts&tag=Testing");
    });

    test("offers the books of the posts, and chooses one", async () => {
      vi.mocked(fetchUserPosts).mockReturnValue(okAsync([makePost()]));
      vi.mocked(fetchUserPostCounts).mockReturnValue(
        okAsync({ tags: [], books: [{ book: cleanCode, postCount: 2 }] }),
      );
      renderPosts();

      await userEvent.click(await screen.findByRole("combobox", { name: "Add a book" }));
      await userEvent.click(await screen.findByRole("option", { name: /Clean Code/ }));

      await screen.findByText("Search: ?book=OL17618370W");
    });

    test("keeps the options that have what's typed", async () => {
      vi.mocked(fetchUserPosts).mockReturnValue(okAsync([makePost()]));
      vi.mocked(fetchUserPostCounts).mockReturnValue(
        okAsync({
          tags: [
            { tag: testing, postCount: 3 },
            { tag: java, postCount: 1 },
          ],
          books: [],
        }),
      );
      renderPosts();

      await userEvent.type(await screen.findByRole("combobox", { name: "Add a tag" }), "jav");

      const options = await screen.findAllByRole("option");
      expect(options.map((option) => option.textContent)).toEqual(["Java1"]);
    });

    test("counts the options with the address's filters, and leaves the chosen tag and book out", async () => {
      vi.mocked(fetchUserPosts).mockReturnValue(okAsync([makePost()]));
      vi.mocked(findTags).mockReturnValue(okAsync([testing]));
      vi.mocked(fetchUserPostCounts).mockReturnValue(
        okAsync({
          tags: [
            { tag: testing, postCount: 1 },
            { tag: java, postCount: 1 },
          ],
          books: [{ book: cleanCode, postCount: 1 }],
        }),
      );
      renderPosts({ url: "/profile?tag=testing&book=OL17618370W&type=original" });

      await userEvent.click(await screen.findByRole("combobox", { name: "Add a tag" }));
      const tagOptions = await screen.findAllByRole("option");
      expect(tagOptions.map((option) => option.textContent)).toEqual(["Java1"]);
      await userEvent.keyboard("{Escape}");
      await userEvent.click(screen.getByRole("combobox", { name: "Add a book" }));
      await screen.findByText("No books to add");
      expect(fetchUserPostCounts).toHaveBeenCalledWith(7, {
        tagId: [5],
        bookKey: "OL17618370W",
        type: "original",
      });
    });

    test("asks for the posts of the address's filters, with the id of the tag of its name", async () => {
      vi.mocked(fetchUserPosts).mockReturnValue(okAsync([makePost()]));
      vi.mocked(findTags).mockReturnValue(
        okAsync([
          { id: 6, name: "Testing tools" },
          { id: 5, name: "Testing" },
        ]),
      );
      const url =
        "/profile?tab=posts&tag=testing&book=OL17618370W&area=architecture&visibility=private&type=repost";

      renderPosts({ isOwnProfile: true, url });

      await screen.findByRole("heading", { name: "Finished Clean Code" });
      expect(fetchUserPosts).toHaveBeenCalledExactlyOnceWith(7, {
        tagId: [5],
        bookKey: "OL17618370W",
        area: ["architecture"],
        visibility: ["private"],
        type: "repost",
      });
    });

    test("keeps a chosen type in the address next to the tab, and asks for its posts", async () => {
      vi.mocked(fetchUserPosts).mockReturnValue(okAsync([makePost()]));
      renderPosts({ url: "/profile?tab=posts" });

      const type = await screen.findByRole("combobox", { name: "Type" });
      await userEvent.selectOptions(type, "Reposts");

      await screen.findByText("Search: ?tab=posts&type=repost");
      await waitFor(() =>
        expect(fetchUserPosts).toHaveBeenLastCalledWith(7, { type: "repost" }),
      );
    });

    test("asks for the posts of the visibility chosen on the user's own profile", async () => {
      vi.mocked(fetchUserPosts).mockReturnValue(okAsync([makePost()]));
      renderPosts({ isOwnProfile: true });

      const visibility = await screen.findByRole("combobox", { name: "Visibility" });
      await userEvent.selectOptions(visibility, "Only me");

      await waitFor(() =>
        expect(fetchUserPosts).toHaveBeenLastCalledWith(7, { visibility: ["private"] }),
      );
    });

    test("has no Visibility filter on another reader's profile", async () => {
      vi.mocked(fetchUserPosts).mockReturnValue(okAsync([makePost()]));
      renderPosts();

      await screen.findByRole("combobox", { name: "Type" });
      expect(screen.queryByRole("combobox", { name: "Visibility" })).toBeNull();
    });

    test("names the address's book by its title, and removes it", async () => {
      vi.mocked(fetchUserPosts).mockReturnValue(okAsync([makePost()]));
      vi.mocked(fetchBook).mockReturnValue(okAsync(cleanCodeDetails));
      renderPosts({ url: "/profile?book=OL17618370W&area=architecture" });

      const removeBook = await screen.findByRole("button", {
        name: "Remove the book Clean Code",
      });
      await userEvent.click(removeBook);

      await screen.findByText("Search: ?area=architecture");
    });

    test("shows No posts match for a tag the catalog does not have, without asking for the posts", async () => {
      vi.mocked(findTags).mockReturnValue(okAsync([{ id: 6, name: "Testing tools" }]));

      renderPosts({ url: "/profile?tag=testing" });

      await screen.findByText("No posts match");
      expect(screen.queryByText("No posts yet")).toBeNull();
      expect(fetchUserPosts).not.toHaveBeenCalled();
    });

    test("clears the filters from the empty list, and keeps the tab", async () => {
      vi.mocked(fetchUserPosts).mockReturnValue(okAsync([]));
      renderPosts({ url: "/profile?tab=posts&area=mobile&type=original" });

      await userEvent.click(await screen.findByRole("button", { name: "Clear the filters" }));

      await screen.findByText("Search: ?tab=posts");
    });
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

  test("notifies that the reader no longer exists, not that the session ended, when the API answers USER_NOT_FOUND", async () => {
    vi.mocked(fetchUserPosts).mockReturnValue(
      errAsync({ code: "USER_NOT_FOUND", message: "User not found" }),
    );

    renderPosts();

    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledExactlyOnceWith("This reader no longer exists."),
    );
  });
});
