export type SpecialistType = 'Medical Officer (MO)' | 'Chest Physician' | 'Radiologist' | 'Other';

/** Logged-in Clinical Specialist (PRD: role may be MO and above, chest physician, radiologist, ...). */
export interface ClinicalSpecialist {
  userId: number;
  userName: string;
  fullName: string;
  specialistType: SpecialistType;
  /** Cases are limited to this location (PRD: "user's mapped location"). */
  mappedLocation: string;
}

export interface LoginResult {
  key: string;
  user: ClinicalSpecialist;
}
