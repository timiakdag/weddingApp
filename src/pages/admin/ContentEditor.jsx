// The admin's content editor: pick a page, edit it, preview it, save it. Each page in PAGE_CONTENT
// has a kind: "text" pages are one Markdown box, "faq" pages (Q+A) a list of entries.
//
// Props (all owned by Admin.jsx, so they survive this editor being hidden and shown again):
//   pageId, setPageId    which PAGE_CONTENT page is being edited
//   drafts, setDrafts    { pageId: draft } only for pages the admin has changed: a string for text
//                        pages, an items array for FAQ pages. A page with no draft shows the saved
//                        content, so nothing has to be copied into state when data loads.
//   savedDocs            the pageContent query's data ({ pageId: savedDoc }), undefined until loaded
//   loadFailed           true when that query failed and there's nothing to show
//   userEmail            saved as updatedBy
//
// Local state (fine to lose when the editor is hidden):
//   openPanel          null | "help" | "preview": which modal is open (one value, never both)
//   faqErrorsShownFor  the pageId where Save was blocked by missing questions or answers. Errors
//                      show only after that, then update live as the admin fixes them (like RSVP).
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PAGE_CONTENT, MAX_BODY_LENGTH, savePageContent, saveFaqItems } from "../../lib/content/pageContent";
import { validateFaqItems } from "../../lib/content/faqItems";
import { savedEditorContent, isDraftUnsaved } from "../../lib/content/admin/drafts";
import { pageContentQuery } from "../../lib/content/usePageContent";
import SiteFrame from "../../reactComponents/layout/SiteFrame";
import ContentWrapper from "../../reactComponents/layout/ContentWrapper";
import MarkdownContent from "../../reactComponents/shared/MarkdownContent";
import FaqList from "../../reactComponents/shared/FaqList";
import Modal from "../../reactComponents/shared/Modal";
import Spinner from "../../reactComponents/shared/Spinner";
import EditorFooter from "../../reactComponents/admin/EditorFooter";
import FaqEditor from "../../reactComponents/admin/FaqEditor";
import FormatHelp from "../../reactComponents/admin/FormatHelp";

const PAGE_IDS = Object.keys(PAGE_CONTENT);

function saveErrorMessage(error) {
  return error?.code === "permission-denied"
    ? "This account isn't an admin."
    : "Couldn't save. Check your connection and try again.";
}

function ContentEditor({ pageId, setPageId, drafts, setDrafts, savedDocs, loadFailed, userEmail }) {
  const queryClient = useQueryClient();
  const [openPanel, setOpenPanel] = useState(null);
  const [faqErrorsShownFor, setFaqErrorsShownFor] = useState(null);

  // Saving waits for the refreshed text before finishing, so "Unsaved" never flickers back.
  const saveMutation = useMutation({
    mutationFn: ({ pageId: savedPageId, kind: savedKind, content: savedContent }) =>
      savedKind === "faq"
        ? saveFaqItems(savedPageId, savedContent, userEmail)
        : savePageContent(savedPageId, savedContent, userEmail),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: pageContentQuery.queryKey }),
  });

  const { kind, title } = PAGE_CONTENT[pageId];
  const isFaq = kind === "faq";
  const savedDoc = savedDocs?.[pageId];
  const draft = drafts[pageId];
  const content = draft ?? savedEditorContent(savedDoc, pageId);
  const isDirty = isDraftUnsaved(pageId, draft, savedDoc);
  const faqErrors = isFaq && faqErrorsShownFor === pageId ? validateFaqItems(content) : [];

  function setDraft(newContent) {
    setDrafts(prev => ({ ...prev, [pageId]: newContent }));
  }

  function handleSave() {
    // Every entry needs a question and an answer. Nothing is saved until they do.
    if (isFaq && validateFaqItems(content).length > 0) {
      setFaqErrorsShownFor(pageId);
      return;
    }
    saveMutation.mutate({ pageId, kind, content });
  }

  const savingThisPage = saveMutation.variables?.pageId === pageId;
  let saveState = "idle";
  if (saveMutation.isPending) {
    saveState = "saving";
  } else if (saveMutation.isError && savingThisPage) {
    saveState = "error";
  } else if (saveMutation.isSuccess && savingThisPage && !isDirty) {
    saveState = "saved";
  }

  return (
    <>
      <label className="mb-3 flex items-center gap-2">
        <span className="font-bold">Page</span>
        <select
          value={pageId}
          onChange={e => setPageId(e.target.value)}
          className="rounded border border-gray-300 px-2 py-1"
        >
          {PAGE_IDS.map(id => (
            <option key={id} value={id}>{PAGE_CONTENT[id].title}</option>
          ))}
        </select>
      </label>

      {savedDocs === undefined ? (
        loadFailed ? (
          // Never show an empty editor here: saving it would overwrite the real content.
          <p role="alert" className="text-red-700">
            Couldn't load the current text. Reload the page to try again.
          </p>
        ) : (
          <Spinner onLight label="Loading the current text…" />
        )
      ) : (
        <>
          {isFaq ? (
            <FaqEditor items={content} errors={faqErrors} onChange={setDraft} />
          ) : (
            <textarea
              value={content}
              onChange={e => setDraft(e.target.value)}
              maxLength={MAX_BODY_LENGTH}
              rows={16}
              aria-label={`${title} text`}
              className="w-full rounded border border-gray-400 p-3 leading-relaxed"
            />
          )}
          <EditorFooter
            lastEdited={savedDoc ? { by: savedDoc.updatedBy, at: savedDoc.updatedAt?.toDate?.() } : null}
            isDirty={isDirty}
            saveState={saveState}
            saveError={saveErrorMessage(saveMutation.error)}
            onHelp={() => setOpenPanel("help")}
            onPreview={() => setOpenPanel("preview")}
            onSave={handleSave}
          />
        </>
      )}

      <Modal open={openPanel === "help"} onClose={() => setOpenPanel(null)} title="Formatting help">
        <FormatHelp />
      </Modal>

      <Modal
        open={openPanel === "preview"}
        onClose={() => setOpenPanel(null)}
        title={`Preview: ${title} (not saved)`}
        fullScreen
      >
        {/* The same frame as the real site (background, Navbar, spacing), at full window size, so
            the content lands exactly where it will on the page.
            Clicks on links and on the Navbar are swallowed in the capture phase (before they reach
            them), so nothing can navigate away from the draft. Other clicks still work, so the Q+A
            +/− buttons open their answers. Not `inert`: that would also block the mouse wheel, and
            long content couldn't be scrolled inside the arch. */}
        <div
          onClickCapture={e => {
            if (e.target.closest("a, [data-site-nav]")) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
        >
          <SiteFrame>
            <ContentWrapper title={title}>
              {isFaq ? <FaqList items={content} /> : <MarkdownContent markdown={content} />}
            </ContentWrapper>
          </SiteFrame>
        </div>
      </Modal>
    </>
  );
}

export default ContentEditor;
