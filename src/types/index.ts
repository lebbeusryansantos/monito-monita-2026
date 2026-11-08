export type FamilyGroupId =
  | 'mandaluyong'
  | 'laguna'
  | 'condo'
  | 'aquino-villanueva'
  | 'paranaque'
  | 'macalinao-garcia'
  | 'cainta'
  | 'bacol'
  | 'egot-villanueva'
  | 'nueve-house'
  | 'cuevas-villanueva';

export interface FamilyGroup {
  id: FamilyGroupId;
  name: string;
  code: string; // e.g. "GRP A"
  location: string;
}

export type WishlistStatus = 'approved' | 'pending' | 'rejected' | 'draft';

export interface WishlistItem {
  id: string;
  participantId: string;
  giftName: string;
  unitPrice: number;
  quantity: number;
  totalCost: number;
  excess: number;
  isSurprise: boolean;
  notes?: string;
  specifications?: string; // e.g. "Color: Black, Size: XL"
  procurementSource?: string; // e.g. "Shopee link" or "Watsons / Mall"
  imageUrl?: string;
  status: WishlistStatus;
  submittedAt: string;
  updatedAt?: string;
  rejectionReason?: string;
  isLate?: boolean;
  isEdited?: boolean;
  isLateEdit?: boolean;
  editorAcknowledgment?: 'self' | 'behalf';
  editorAcknowledgedAt?: string;
  // Version continuity: previously approved snapshot while an edit is pending
  previousApprovedVersion?: Omit<WishlistItem, 'previousApprovedVersion'>;
}

export interface Participant {
  id: string;
  name: string;
  groupId: FamilyGroupId;
  groupName: string;
  pin?: string;
  activeWishlist?: WishlistItem;
  // Private organizer fulfillment audit
  fulfillment?: {
    grantedOnTheDay: boolean | null; // Yes/No/Pending
    pickedBy: string; // Secret Santa / Donor name revealed on Revelation Day
    notes?: string;
  };
}
