export enum UserRole {
  ADMIN = 'ADMIN',
  EMPLOYEE = 'EMPLOYEE',
}

export interface User {
  id: string;
  username: string;
  fullName: string;
  pin: string; // Simple password/pin for login
  role: UserRole;
  hourlyRate: number; // Salary per hour
  avatarUrl?: string;
}

export interface TimeLog {
  id: string;
  userId: string;
  startTime: string; // ISO String
  endTime: string | null; // ISO String or null if currently working
  note?: string;
}

export interface MonthlyReportItem {
  userId: string;
  userName: string;
  hourlyRate: number;
  todayHours: number; // Hours worked specifically today
  totalHours: number;
  totalPay: number;
  logsCount: number;
}