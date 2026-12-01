export type StoredDraft = {
  id: string;
  to: string;
  subject: string;
  body: string;
};

export function acceptStoredDraft(
  stored: StoredDraft | null,
  request: { id?: string; to?: string; subject?: string; body?: string },
): StoredDraft | null {
  if (!stored || request.id !== stored.id) return null;
  return {
    id: stored.id,
    to: stored.to,
    subject: stored.subject,
    body: stored.body,
  };
}
