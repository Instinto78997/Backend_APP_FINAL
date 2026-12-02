export interface InspectorProfile {
  id: number;
  fullName: string;
  email: string;
  studentId: string;
  phone: string;
  role: string;
  zone: string;
}

export interface InspectionType {
  id: number;
  name: string;
}

export type InspectionStatus = 'Conforme' | 'No conforme';
export type InspectionSeverity = 'Baja' | 'Media' | 'Alta' | 'Crítica';

export interface InspectionPhoto {
  id: number;
  url: string;
}

export interface Inspection {
  id: number;
  code: string;
  siteName: string;
  typeId: number;
  typeName: string;
  inspectedAt: Date;
  status: InspectionStatus;
  severity: InspectionSeverity | null;
  observations: string | null;
  followUp: Date | null;
  photos: InspectionPhoto[];
}
