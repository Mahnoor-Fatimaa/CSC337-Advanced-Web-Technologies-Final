import type { DefaultSession } from 'next-auth';
import type { Role } from '@/lib/types';

declare module 'next-auth' {
  interface Session {
    user: DefaultSession['user'] & { id: string; username: string; role: Role };
  }
  interface User {
    username: string;
    role: Role;
    accessToken: string;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    username: string;
    role: Role;
    accessToken: string;
  }
}
