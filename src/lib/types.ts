export type Role = 'student' | 'staff' | 'admin';
export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

/** Resource (A): a clinic slot. */
export interface ClinicSlot {
  id: number;
  name: string;
  date: string;
  startTime: string;
  endTime: string;
  capacity: number;
  booked: number;
  available: number;
}

/** Booking (B): an appointment. */
export interface Appointment {
  id: number;
  resourceId: number;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
  resource: Pick<ClinicSlot, 'id' | 'name' | 'date' | 'startTime' | 'endTime'>;
}

export interface StaffAppointment extends Appointment {
  student: { name: string; username: string };
}

export interface Page<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}
