import { useRef, type ChangeEvent, type KeyboardEvent } from 'react';
import type { Post, PostAuthor } from '~/api/generated';
import { PostContent } from '~/features/post/post-content';
import { BookField } from './book-field';
import { CoverDropZone } from './cover-drop-zone';
import { EditorStatusBar } from './editor-status-bar';
import { PostBodyEditor } from './post-body-editor';
import { MAX_BODY_LENGTH, usePostEditor } from './post-editor.hook';
import { TagListField } from './tag-list-field';

type PostEditorProps = { author: PostAuthor; editedPost?: Post };

/**
 * The cover, the title, the summary and the body, with the tags and the book under them. The
 * preview shows the post as its page will; the editor stays underneath, hidden, with its history.
 */
export function PostEditor({ author, editedPost }: PostEditorProps) {
  const {
    draft,
    bodyEditorStart,
    wordCount,
    draftStatus,
    coverUrl,
    errors,
    isFocusMode,
    previewedAt,
    isPreviewing,
    isEditing,
    isPublishing,
    changeTitle,
    changeSummary,
    changeBody,
    changeTags,
    changeBook,
    changeVisibility,
    chooseCover,
    removeCover,
    setIsFocusMode,
    setIsPreviewing,
    discard,
    publish,
  } = usePostEditor(author, editedPost);
  const summaryField = useRef<HTMLTextAreaElement>(null);
  const titleIsInvalid = errors.title ? true : undefined;
  const previewSummary = draft.summary || null;
  const bodyLength = draft.body.length;

  return (
    <>
      {isPreviewing && previewedAt && (
        <article aria-label="Preview" className="bg-post-paper pb-24 font-profile">
          <PostContent
            author={author}
            title={draft.title}
            summary={previewSummary}
            body={draft.body}
            coverUrl={coverUrl}
            createdAt={previewedAt}
            visibility={draft.visibility}
          />
        </article>
      )}
      <main hidden={isPreviewing} className="mx-auto max-w-[64rem] px-4 pt-8 pb-40 sm:px-6 lg:pt-12">
        <CoverDropZone
          coverUrl={coverUrl}
          onChoose={chooseCover}
          onRemove={removeCover}
          error={errors.cover}
        />
        <div className="mt-12 lg:pr-48">
          <textarea
            aria-label="Title"
            aria-invalid={titleIsInvalid}
            aria-describedby="title-error"
            placeholder="Title"
            rows={1}
            maxLength={150}
            value={draft.title}
            onChange={updateTitle}
            onKeyDown={moveToSummaryOnEnter}
            className="field-sizing-content w-full resize-none bg-transparent font-sans text-4xl leading-tight font-bold tracking-tight text-editor-ink outline-none placeholder:text-editor-label sm:text-5xl"
          />
          {errors.title && (
            <p id="title-error" className="mt-1 text-sm text-red-600">
              {errors.title}
            </p>
          )}
          <textarea
            ref={summaryField}
            aria-label="Summary"
            placeholder="A short summary under the title"
            rows={1}
            maxLength={300}
            value={draft.summary}
            onChange={updateSummary}
            onKeyDown={keepOnOneLine}
            className="field-sizing-content mt-6 w-full resize-none bg-transparent font-editor-serif text-2xl leading-snug text-editor-muted outline-none placeholder:text-editor-label sm:text-3xl"
          />
        </div>
        <div className="mt-8">
          <PostBodyEditor
            key={bodyEditorStart.key}
            initialMarkdown={bodyEditorStart.markdown}
            onChange={changeBody}
            isFocusMode={isFocusMode}
          />
        </div>
        <div className="mt-16 flex flex-col gap-6 border-t border-line pt-6 sm:flex-row sm:items-start sm:justify-between">
          <TagListField tags={draft.tags} onChange={changeTags} />
          <BookField book={draft.book} onChange={changeBook} error={errors.book} />
        </div>
      </main>
      <EditorStatusBar
        isFocusMode={isFocusMode}
        onFocusModeChange={setIsFocusMode}
        wordCount={wordCount}
        draftStatus={draftStatus}
        onDiscardDraft={discard}
        bodyLength={bodyLength}
        maxBodyLength={MAX_BODY_LENGTH}
        bodyError={errors.body}
        visibility={draft.visibility}
        onVisibilityChange={changeVisibility}
        isPreviewing={isPreviewing}
        onPreviewChange={setIsPreviewing}
        isEditing={isEditing}
        isPublishing={isPublishing}
        onPublish={publish}
      />
    </>
  );

  function updateTitle(event: ChangeEvent<HTMLTextAreaElement>) {
    changeTitle(event.target.value);
  }

  function updateSummary(event: ChangeEvent<HTMLTextAreaElement>) {
    changeSummary(event.target.value);
  }

  function moveToSummaryOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter') return;

    event.preventDefault();
    summaryField.current?.focus();
  }

  function keepOnOneLine(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter') event.preventDefault();
  }
}
