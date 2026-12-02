import type { Pool } from 'pg';
import type { Inspection, InspectionType, InspectorProfile } from '../../domain/models.js';
import type { InspectionInput, InspectionRepository, SavedPhoto, UserCredentials, UserRepository, ProfileUpdate } from '../../application/ports.js';

const profileColumns = 'id, full_name AS "fullName", email, student_id AS "studentId", phone, role, zone';
const inspectionColumns = `SELECT i.id, i.code, i.site_name AS "siteName", i.type_id AS "typeId", t.name AS "typeName", i.inspected_at AS "inspectedAt", i.status, i.severity, i.observations, i.follow_up AS "followUp", COALESCE(json_agg(json_build_object('id', p.id, 'url', p.url)) FILTER (WHERE p.id IS NOT NULL), '[]') AS photos FROM inspections i JOIN inspection_types t ON t.id = i.type_id LEFT JOIN photos p ON p.inspection_id = i.id`;

export class PostgresUserRepository implements UserRepository {
  constructor(private readonly pool: Pool) {}
  async findCredentialsByEmail(email: string): Promise<UserCredentials | undefined> {
    const result = await this.pool.query('SELECT id, email, password_hash AS "passwordHash" FROM users WHERE email = $1', [email]);
    return result.rows[0];
  }
  async getProfile(userId: number): Promise<InspectorProfile | undefined> {
    const result = await this.pool.query('SELECT ' + profileColumns + ' FROM users WHERE id = $1', [userId]);
    return result.rows[0];
  }
  async updateProfile(userId: number, profile: ProfileUpdate): Promise<InspectorProfile | undefined> {
    const result = await this.pool.query('UPDATE users SET full_name=$1, phone=$2, role=$3, zone=$4 WHERE id=$5 RETURNING ' + profileColumns,
      [profile.fullName, profile.phone, profile.role, profile.zone, userId]);
    return result.rows[0];
  }
}

export class PostgresInspectionRepository implements InspectionRepository {
  constructor(private readonly pool: Pool) {}
  async listTypes(): Promise<InspectionType[]> {
    const result = await this.pool.query('SELECT id, name FROM inspection_types ORDER BY name');
    return result.rows;
  }
  async hasType(typeId: number): Promise<boolean> {
    const result = await this.pool.query('SELECT 1 FROM inspection_types WHERE id=$1', [typeId]);
    return Boolean(result.rowCount);
  }
  async create(userId: number, input: InspectionInput, photos: SavedPhoto[]): Promise<Inspection> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock($1)', [userId]);
      const seq = await client.query('SELECT COALESCE(MAX(sequence_no),0)+1 AS n FROM inspections WHERE user_id=$1', [userId]);
      const user = await client.query('SELECT right(student_id,4) AS suffix FROM users WHERE id=$1', [userId]);
      if (!user.rowCount) throw new Error('Inspector no encontrado');
      const sequence = Number(seq.rows[0].n);
      const code = 'INS-' + user.rows[0].suffix + '-' + String(sequence).padStart(3, '0');
      const inserted = await client.query(
        'INSERT INTO inspections(user_id,sequence_no,code,site_name,type_id,inspected_at,status,severity,observations,follow_up) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id',
        [userId, sequence, code, input.siteName, input.typeId, input.inspectedAt, input.status,
          input.status === 'No conforme' ? input.severity ?? null : null,
          input.status === 'No conforme' ? input.observations ?? null : null, input.followUp ?? null]);
      const id = Number(inserted.rows[0].id);
      for (const photo of photos) await client.query('INSERT INTO photos(inspection_id,storage_name,url) VALUES($1,$2,$3)', [id, photo.storageName, photo.url]);
      const result = await client.query(inspectionColumns + ' WHERE i.id=$1 AND i.user_id=$2 GROUP BY i.id,t.name', [id, userId]);
      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  }
  async list(userId: number, status?: string): Promise<Inspection[]> {
    const values: unknown[] = [userId];
    let where = ' WHERE i.user_id=$1';
    if (status) { values.push(status); where += ' AND i.status=$2'; }
    const result = await this.pool.query(inspectionColumns + where + ' GROUP BY i.id,t.name ORDER BY i.inspected_at DESC,i.id DESC', values);
    return result.rows;
  }
  async find(userId: number, inspectionId: number): Promise<Inspection | undefined> {
    const result = await this.pool.query(inspectionColumns + ' WHERE i.id=$1 AND i.user_id=$2 GROUP BY i.id,t.name', [inspectionId, userId]);
    return result.rows[0];
  }
  async delete(userId: number, inspectionId: number): Promise<string[] | undefined> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const owned = await client.query('SELECT p.storage_name AS "storageName" FROM inspections i LEFT JOIN photos p ON p.inspection_id=i.id WHERE i.id=$1 AND i.user_id=$2 FOR UPDATE OF i', [inspectionId, userId]);
      if (!owned.rowCount) { await client.query('ROLLBACK'); return undefined; }
      await client.query('DELETE FROM inspections WHERE id=$1 AND user_id=$2', [inspectionId, userId]);
      await client.query('COMMIT');
      return owned.rows.map((row: { storageName: string | null }) => row.storageName).filter((name: string | null): name is string => Boolean(name));
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }
}
