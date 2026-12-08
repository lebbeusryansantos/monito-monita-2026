import { FamilyGroup, Participant, WishlistItem } from '../types';

export const FAMILY_GROUPS: FamilyGroup[] = [
  { id: 'mandaluyong', code: 'GRP A', name: 'Mandaluyong', location: 'Mandaluyong City' },
  { id: 'laguna', code: 'GRP B', name: 'Laguna', location: 'Laguna Province' },
  { id: 'condo', code: 'GRP C', name: 'Condo', location: 'Makati Condo' },
  { id: 'aquino-villanueva', code: 'GRP D', name: 'Aquino-Villanueva Family', location: 'Quezon City' },
  { id: 'paranaque', code: 'GRP E', name: 'Parañaque', location: 'Parañaque City' },
  { id: 'macalinao-garcia', code: 'GRP F', name: 'Macalinao-Garcia Family', location: 'Santa Rosa / Calamba' },
  { id: 'cainta', code: 'GRP G', name: 'Cainta', location: 'Cainta, Rizal' },
  { id: 'bacol', code: 'GRP H', name: 'Villanueva-Bacol', location: 'Bulacan' },
  { id: 'egot-villanueva', code: 'GRP I', name: 'Egot-Villanueva Family', location: 'Marikina City' },
  { id: 'nueve-house', code: 'GRP J', name: 'Mandaluyong V2', location: 'San Juan' },
  { id: 'cuevas-villanueva', code: 'GRP K', name: 'Cuevas-Villanueva Family', location: 'Metro Manila' },
];

export const INITIAL_PARTICIPANTS: Participant[] = [
  // --- GRP A: MANDALUYONG ---
  {
    id: 'p-ryan',
    name: 'Ryan',
    groupId: 'mandaluyong',
    groupName: 'Mandaluyong',
    pin: '1234',
  },
  {
    id: 'p-aries',
    name: 'Aries',
    groupId: 'mandaluyong',
    groupName: 'Mandaluyong',
    pin: '1234',
  },
  {
    id: 'p-maribel',
    name: 'Maribel',
    groupId: 'mandaluyong',
    groupName: 'Mandaluyong',
    pin: '1234',
  },
  {
    id: 'p-arianne',
    name: 'Arianne',
    groupId: 'mandaluyong',
    groupName: 'Mandaluyong',
    pin: '1234',
  },

  // --- GRP B: LAGUNA ---
  {
    id: 'p-ian',
    name: 'Ian',
    groupId: 'laguna',
    groupName: 'Laguna',
    pin: '1234',
  },
  {
    id: 'p-arnel',
    name: 'Arnel',
    groupId: 'laguna',
    groupName: 'Laguna',
    pin: '1234',
  },
  {
    id: 'p-edna',
    name: 'Edna',
    groupId: 'laguna',
    groupName: 'Laguna',
    pin: '1234',
  },
  {
    id: 'p-ira',
    name: 'Ira',
    groupId: 'laguna',
    groupName: 'Laguna',
    pin: '1234',
  },

  // --- GRP C: CONDO ---
  {
    id: 'p-aren',
    name: 'Aren',
    groupId: 'condo',
    groupName: 'Condo',
    pin: '1234',
  },
  {
    id: 'p-luisa',
    name: 'Luisa',
    groupId: 'condo',
    groupName: 'Condo',
    pin: '1234',
  },

  // --- GRP D: AQUINO-VILLANUEVA FAMILY ---
  {
    id: 'p-john-mark',
    name: 'John Mark',
    groupId: 'aquino-villanueva',
    groupName: 'Aquino-Villanueva Family',
    pin: '1234',
  },
  {
    id: 'p-maine',
    name: 'Maine',
    groupId: 'aquino-villanueva',
    groupName: 'Aquino-Villanueva Family',
    pin: '1234',
  },

  // --- GRP E: PARAÑAQUE ---
  {
    id: 'p-almer',
    name: 'Almer',
    groupId: 'paranaque',
    groupName: 'Parañaque',
    pin: '1234',
  },
  {
    id: 'p-may',
    name: 'May',
    groupId: 'paranaque',
    groupName: 'Parañaque',
    pin: '1234',
  },

  // --- GRP F: MACALINAO-GARCIA FAMILY ---
  {
    id: 'p-iggy',
    name: 'Iggy',
    groupId: 'macalinao-garcia',
    groupName: 'Macalinao-Garcia Family',
    pin: '1234',
  },
  {
    id: 'p-diane',
    name: 'Diane',
    groupId: 'macalinao-garcia',
    groupName: 'Macalinao-Garcia Family',
    pin: '1234',
  },
  {
    id: 'p-leah',
    name: 'Leah',
    groupId: 'macalinao-garcia',
    groupName: 'Macalinao-Garcia Family',
  },

  // --- GRP G: CAINTA ---
  {
    id: 'p-jun',
    name: 'Jun',
    groupId: 'cainta',
    groupName: 'Cainta',
    pin: '1234',
  },
  {
    id: 'p-tess',
    name: 'Tess',
    groupId: 'cainta',
    groupName: 'Cainta',
    pin: '1234',
  },
  {
    id: 'p-yha-nho',
    name: 'Yha-nho',
    groupId: 'cainta',
    groupName: 'Cainta',
    pin: '1234',
  },
  {
    id: 'p-yhee-nha',
    name: 'Yhee-nha',
    groupId: 'cainta',
    groupName: 'Cainta',
    pin: '1234',
  },

  // --- GRP H: VILLANUEVA-BACOL ---
  {
    id: 'p-rj',
    name: 'RJ',
    groupId: 'bacol',
    groupName: 'Villanueva-Bacol',
    pin: '1234',
  },
  {
    id: 'p-yheen-yan',
    name: 'Yheen-yhan',
    groupId: 'bacol',
    groupName: 'Villanueva-Bacol',
    pin: '1234',
  },
  {
    id: 'p-az',
    name: 'AZ',
    groupId: 'bacol',
    groupName: 'Villanueva-Bacol',
    pin: '1234',
  },

  // --- GRP I: EGOT-VILLANUEVA FAMILY ---
  {
    id: 'p-yhee-nho',
    name: 'Yhee-nho',
    groupId: 'egot-villanueva',
    groupName: 'Egot-Villanueva Family',
    pin: '1234',
  },
  {
    id: 'p-jean',
    name: 'Jean',
    groupId: 'egot-villanueva',
    groupName: 'Egot-Villanueva Family',
    pin: '1234',
  },
  {
    id: 'p-eon',
    name: 'Eon',
    groupId: 'egot-villanueva',
    groupName: 'Egot-Villanueva Family',
  },

  // --- GRP J: MANDALUYONG V2 ---
  {
    id: 'p-marit',
    name: 'Marit',
    groupId: 'nueve-house',
    groupName: 'Mandaluyong V2',
    pin: '1234',
  },
  {
    id: 'p-roel',
    name: 'Roel',
    groupId: 'nueve-house',
    groupName: 'Mandaluyong V2',
    pin: '1234',
  },

  // --- GRP K: CUEVAS-VILLANUEVA FAMILY ---
  {
    id: 'p-lorenz',
    name: 'Lorenz',
    groupId: 'cuevas-villanueva',
    groupName: 'Cuevas-Villanueva Family',
    pin: '1234',
  },
  {
    id: 'p-hazel',
    name: 'Hazel',
    groupId: 'cuevas-villanueva',
    groupName: 'Cuevas-Villanueva Family',
    pin: '1234',
  },
];
