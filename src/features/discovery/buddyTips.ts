export function buddyTip(path: string) {
  switch (path) {
    case "/": return "Pick an exam to narrow your search.";
    case "/college": return "Filter by branch and semester.";
    case "/campus-marketplace": return "Clear filters to see more listings.";
    case "/upload": return "Save a draft before you publish.";
    case "/account": return "Check your inbox for the verification link.";
  }
}

const destinations: Record<string, string> = {
  "/": "Browse study notes across exams and subjects.",
  "/college": "Find materials shared at your college.",
  "/campus-marketplace": "Browse items available for campus pickup.",
  "/upload": "Share notes or list a campus item.",
  "/messages": "Read and reply to student conversations.",
  "/account": "Sign in or manage your Shelf account.",
  "/account/dashboard": "Edit your profile and verify your college.",
  "/my-stuff": "Manage listings, drafts and saved notes.",
  "/saved-notes": "Revisit the notes you bookmarked.",
  "/moderation": "Review flagged content and pending requests.",
  "#top": "Return to the top of this page.",
};

const actions: [RegExp, string][] = [
  [/show next sheet|bring to front/i, "Flip through sample study sheets."],
  [/campus materials/i, "Share course notes with students at your college."],
  [/campus marketplace/i, "Offer an item to students on your campus."],
  [/explore .public/i, "Share study materials with all Shelf students."],
  [/account menu/i, "Open your profile, library and account options."],
  [/clear search/i, "Remove the current search term."],
  [/clear|reset filters/i, "Remove filters to see more results."],
  [/search marketplace/i, "Search for a product on campus."],
  [/search name|username/i, "Find a conversation by name or username."],
  [/back to inbox/i, "Return to your conversations."],
  [/save decision/i, "Apply the selected moderation decision."],
  [/approve/i, "Accept this pending request."],
  [/reject/i, "Decline this request after review."],
  [/resend/i, "Request another verification email."],
  [/back to search/i, "Return to the study materials list."],
  [/view fullscreen/i, "Expand the PDF for distraction-free reading."],
  [/print pdf/i, "Open the print options for this document."],
  [/^following$/i, "Stop following this uploader."],
  [/^follow$/i, "Follow the student who shared these notes."],
  [/^message$/i, "Start a conversation with the uploader."],
  [/search/i, "Find notes by exam, subject, topic or title."],
  [/sort/i, "Order results by relevance, date or price."],
  [/view pdf|open pdf|preview/i, "Read the document before you download it."],
  [/download/i, "Save a copy of this file on your device."],
  [/pickup location/i, "Check where you can collect this item."],
  [/pickup/i, "Ask the owner to arrange a campus pickup."],
  [/report/i, "Tell moderators why this listing needs review."],
  [/save draft/i, "Keep your work private and finish it later."],
  [/save changes/i, "Apply your edits to this listing."],
  [/saved|remove bookmark/i, "Remove this bookmark from your library."],
  [/^save$|bookmark/i, "Keep this note in your saved library."],
  [/delete/i, "Remove this item from your listings."],
  [/edit|continue draft/i, "Open this listing to make changes."],
  [/create listing|publish/i, "Submit this listing for publication."],
  [/verify|verification/i, "Confirm your details to unlock campus features."],
  [/sign out/i, "End your Shelf session on this device."],
  [/sign in|log in/i, "Access your library, messages and uploads."],
  [/register|sign up|create account/i, "Create a Shelf account with your email."],
  [/forgot|reset password/i, "Recover access to your account."],
  [/next|previous/i, "Move between pages of results."],
  [/retry/i, "Try loading this section again."],
  [/share/i, "Share a link with another student."],
  [/send/i, "Send your message to this student."],
];

export function featureTip(control: Element) {
  const href = control.getAttribute("href") ?? "";
  if (href.startsWith("/notes/")) return "Open the note and its reading tools.";
  if (href.startsWith("/members/")) return "See this student's profile and shared notes.";
  if (href.startsWith("/upload?draft=")) return "Continue editing this listing.";
  if (href.startsWith("?tab=")) return "Switch between your listings, drafts and saved notes.";
  if (Object.hasOwn(destinations, href)) return destinations[href];

  const label = control.closest("label");
  const name = (control.getAttribute("aria-label") || control.getAttribute("title") ||
    label?.firstChild?.textContent || control.getAttribute("name") ||
    control.textContent || "").trim().replace(/\s+/g, " ").slice(0, 48);
  if (control.closest(".hero-filters")) return `Show resources for ${name}. Select again to clear.`;
  if (control.closest(".search-main")) return "Press / to search notes by exam, subject or topic.";
  if (control.matches(".note-document .reader-page")) return "Use the page controls below or expand the PDF to read.";
  if (control.closest(".document-footer, .note-pager") && /^(Previous|Next)$/.test(name)) {
    return name === "Next" ? "Read the next PDF page." : "Go back one PDF page.";
  }
  if (control.matches(".note-card")) return "Preview the notes here or open the full reader.";
  if (control.matches(".market-card")) return "Check the item details and arrange pickup with the owner.";
  if (control.matches("input[type=file]")) return "Choose files from your device to attach.";
  if (control.matches("input[type=password]")) return "Enter your password for this account.";
  if (control.matches("input[type=email]")) return "Use the email linked to your account.";
  if (control.matches("input[name=title]")) return "Choose a title students can find easily.";
  if (control.matches("textarea[name=description]")) return "Describe what students will receive.";
  if (control.matches("input[name=price]")) return "Set the selling price in rupees.";
  if (control.matches("input[name=pricing]")) return "Choose whether to offer this for free or sell it.";
  if (control.matches("select") && !/sort/i.test(name)) {
    return control.closest(".discovery") ? `Narrow results by ${name.toLowerCase()}.` : `Choose a value for ${name}.`;
  }
  const action = actions.find(([pattern]) => pattern.test(name));
  if (action) return action[1];
  if (control.matches("textarea")) return "Write your message here.";
  if (!name) return control.matches("input") ? "Fill in this field to complete the form." : undefined;
  if (control.matches("input")) return `Enter your ${name.toLowerCase()} here.`;
  if (control.matches("a, summary")) return `Open ${name}.`;
  return `Select “${name}” to use this option.`;
}
