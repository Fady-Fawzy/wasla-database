// Unsent text, kept for this browser tab: chat messages, so leaving a conversation and coming back keeps
// them, and a form whose save was refused because the session had ended.
const PREFIX = "wasla.chatDraft:";
const FORM_PREFIX = "wasla.formDraft:";
const OWNER_KEY = "wasla.draftOwner";

/** What was typed in a form of this kind before the session ended, or null. */
export function readFormDraft(kind) {
  try {
    return JSON.parse(sessionStorage.getItem(FORM_PREFIX + kind));
  } catch {
    return null;
  }
}

/** Keeps a form's values; `null` forgets them. */
export function writeFormDraft(kind, values) {
  try {
    if (values) sessionStorage.setItem(FORM_PREFIX + kind, JSON.stringify(values));
    else sessionStorage.removeItem(FORM_PREFIX + kind);
  } catch {
    // As below: without storage the text lives only while the page is open.
  }
}

/** Called when `userId` signs in: unsent text left in this tab by another account is forgotten. */
export function claimDrafts(userId) {
  try {
    const owner = String(userId);
    if (sessionStorage.getItem(OWNER_KEY) !== owner) clearChatDrafts();
    sessionStorage.setItem(OWNER_KEY, owner);
  } catch {
    // Nothing is stored, so there is nothing to keep apart.
  }
}

// The portal is part of the key, so two workspaces opened in one tab never share a draft.
function keyFor(threadId) {
  const portal = typeof window === "undefined" ? "app" : window.location.pathname.split("/")[1] || "app";
  return `${PREFIX}${portal}:${threadId}`;
}

export function readChatDraft(threadId) {
  try {
    return sessionStorage.getItem(keyFor(threadId)) ?? "";
  } catch {
    return "";
  }
}

export function writeChatDraft(threadId, text) {
  try {
    if (text) sessionStorage.setItem(keyFor(threadId), text);
    else sessionStorage.removeItem(keyFor(threadId));
  } catch {
    // Storage can be unavailable (private mode, quota); the draft then lives only while the page is open.
  }
}

/** Forgets every unsent message and form: on sign-out and when the preview switches to another account. */
export function clearChatDrafts() {
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith(PREFIX) || key.startsWith(FORM_PREFIX)) sessionStorage.removeItem(key);
    }
  } catch {
    // Nothing stored, nothing to clear.
  }
}
