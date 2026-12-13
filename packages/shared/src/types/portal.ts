import type { AttendanceRecord } from '../schemas/attendance.schema';
import type { Circular } from '../schemas/circular.schema';
import type { ExamApplication, ExamPerformance, StudentProfile } from '../schemas/academics.schema';
import type { User } from '../schemas/user.schema';

export type PortalDataModule =
  | 'profile'
  | 'attendance'
  | 'cia'
  | 'sea'
  | 'examApplications'
  | 'circulars';

export interface PortalAllValuesResponse {
  user: User;
  profile: StudentProfile;
  attendance: AttendanceRecord;
  cia: ExamPerformance;
  sea: ExamPerformance;
  examApplications: ExamApplication[];
  circulars: Circular[];
  syncedModules?: PortalDataModule[];
}
