/**
 * Monito Monita 2026 - Editor Acknowledgment Store
 *
 * In-memory cache for editor acknowledgments ("self" vs "behalf")
 * with timestamps. Accessible by both wishlist server actions and organizer audit actions.
 */

export interface StoredAcknowledgment {
  type: 'self' | 'behalf';
  acknowledgedAt: string;
}

const editorAcknowledgmentsStore = new Map<string, StoredAcknowledgment>();

export function getEditorAcknowledgment(participantId: string): StoredAcknowledgment | undefined {
  return editorAcknowledgmentsStore.get(participantId);
}

export function setEditorAcknowledgment(
  participantId: string,
  acknowledgment: StoredAcknowledgment
): void {
  editorAcknowledgmentsStore.set(participantId, acknowledgment);
}
