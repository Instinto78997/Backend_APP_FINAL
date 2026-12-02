import type { Inspection, InspectionType, InspectorProfile } from '../domain/models.js';
import type { InspectionInput, InspectionRepository, PasswordHasher, PhotoStore, ProfileUpdate, SavedPhoto, TokenIssuer, UserRepository } from './ports.js';

export class AppError extends Error {
  constructor(message: string, public readonly status: number) { super(message); }
}

export class InspectaService {
  constructor(
    private readonly users: UserRepository,
    private readonly inspections: InspectionRepository,
    private readonly passwords: PasswordHasher,
    private readonly tokens: TokenIssuer,
    private readonly photos: PhotoStore,
  ) {}

  async login(email: string, password: string) {
    const user = await this.users.findCredentialsByEmail(email.toLowerCase());
    if (!user || !(await this.passwords.compare(password, user.passwordHash))) throw new AppError('Credenciales incorrectas', 401);
    const profile = await this.users.getProfile(user.id);
    if (!profile) throw new AppError('Usuario no encontrado', 404);
    return { token: this.tokens.issue({ id: user.id, email: user.email }), profile };
  }

  async getProfile(userId: number): Promise<InspectorProfile> {
    const profile = await this.users.getProfile(userId);
    if (!profile) throw new AppError('Usuario no encontrado', 404);
    return profile;
  }

  async updateProfile(userId: number, profile: ProfileUpdate): Promise<InspectorProfile> {
    const result = await this.users.updateProfile(userId, profile);
    if (!result) throw new AppError('Usuario no encontrado', 404);
    return result;
  }

  listTypes(): Promise<InspectionType[]> { return this.inspections.listTypes(); }

  async createInspection(userId: number, input: InspectionInput, savedPhotos: SavedPhoto[]): Promise<Inspection> {
    const cleanupAndFail = async (message: string): Promise<never> => {
      await this.photos.remove(savedPhotos.map(photo => photo.storageName));
      throw new AppError(message, 422);
    };
    if (input.inspectedAt.getTime() > Date.now()) await cleanupAndFail('La fecha no puede ser futura');
    if (input.status === 'No conforme') {
      if (!input.severity) await cleanupAndFail('Se requiere severidad');
      if (!input.observations || input.observations.trim().length < 20) await cleanupAndFail('Escribe al menos 20 caracteres');
    } else if (input.severity || input.observations) {
      await cleanupAndFail('Conforme no debe incluir severidad u observaciones');
    }
    if (input.followUpEnabled && !input.followUp) await cleanupAndFail('Se requiere fecha de seguimiento');
    if (input.followUpEnabled && input.followUp && input.followUp <= input.inspectedAt) await cleanupAndFail('La fecha debe ser posterior a la inspección');
    const invalidPhotos = savedPhotos.length < 1 || savedPhotos.length > 3 || (input.severity === 'Crítica' && savedPhotos.length < 2);
    if (invalidPhotos) {
      await this.photos.remove(savedPhotos.map(photo => photo.storageName));
      throw new AppError(input.severity === 'Crítica' ? 'Se requieren al menos 2 fotografías para severidad crítica' : 'Adjunta entre 1 y 3 fotografías', 422);
    }
    if (!(await this.inspections.hasType(input.typeId))) {
      await this.photos.remove(savedPhotos.map(photo => photo.storageName));
      throw new AppError('Tipo de inspección inválido', 422);
    }
    try { return await this.inspections.create(userId, input, savedPhotos); }
    catch (error) { await this.photos.remove(savedPhotos.map(photo => photo.storageName)); throw error; }
  }

  listInspections(userId: number, status?: string): Promise<Inspection[]> { return this.inspections.list(userId, status); }

  async getInspection(userId: number, inspectionId: number): Promise<Inspection> {
    const inspection = await this.inspections.find(userId, inspectionId);
    if (!inspection) throw new AppError('Inspección no encontrada', 404);
    return inspection;
  }

  async deleteInspection(userId: number, inspectionId: number): Promise<void> {
    const files = await this.inspections.delete(userId, inspectionId);
    if (!files) throw new AppError('Inspección no encontrada', 404);
    await this.photos.remove(files);
  }
}
