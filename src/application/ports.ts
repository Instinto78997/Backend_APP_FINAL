import type { Inspection, InspectionType, InspectorProfile } from '../domain/models.js';

export interface UserCredentials { id: number; email: string; passwordHash: string; }
export interface ProfileUpdate { fullName: string; phone: string; role: string; zone: string; }
export interface InspectionInput {
  siteName: string; typeId: number; inspectedAt: Date; status: 'Conforme' | 'No conforme';
  severity?: 'Baja' | 'Media' | 'Alta' | 'Crítica' | null; observations?: string | null;
  followUpEnabled?: boolean; followUp?: Date | null;
}
export interface SavedPhoto { storageName: string; url: string; }

export interface UserRepository {
  findCredentialsByEmail(email: string): Promise<UserCredentials | undefined>;
  getProfile(userId: number): Promise<InspectorProfile | undefined>;
  updateProfile(userId: number, profile: ProfileUpdate): Promise<InspectorProfile | undefined>;
}
export interface InspectionRepository {
  listTypes(): Promise<InspectionType[]>;
  hasType(typeId: number): Promise<boolean>;
  create(userId: number, input: InspectionInput, photos: SavedPhoto[]): Promise<Inspection>;
  list(userId: number, status?: string): Promise<Inspection[]>;
  find(userId: number, inspectionId: number): Promise<Inspection | undefined>;
  delete(userId: number, inspectionId: number): Promise<string[] | undefined>;
}
export interface PasswordHasher { compare(plain: string, hash: string): Promise<boolean>; }
export interface TokenIssuer { issue(user: { id: number; email: string }): string; }
export interface PhotoStore { remove(storageNames: string[]): Promise<void>; }
