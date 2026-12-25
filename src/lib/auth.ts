import 'server-only';
import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { api, ApiError } from './api';
import { contextFrom } from './logger';
import type { Role } from './types';

interface LoginResponse {
  accessToken: string;
  user: { id: number; username: string; name: string; email: string; role: Role };
}

export const authOptions: NextAuthOptions = {
  // Matches the lifetime of the API's access token.
  session: { strategy: 'jwt', maxAge: 8 * 60 * 60 },
  pages: { signIn: '/login' },
  providers: [
    CredentialsProvider({
      name: 'Campus account',
      credentials: {
        username: { label: 'Username', type: 'text' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, request) {
        const context = contextFrom(new Headers(request.headers as Record<string, string>));
        try {
          const { accessToken, user } = await api<LoginResponse>('/api/v1/auth/login', {
            method: 'POST',
            body: { username: credentials?.username, password: credentials?.password },
            context,
          });
          return { ...user, id: String(user.id), accessToken };
        } catch (error) {
          // NextAuth passes this message back to the login form.
          throw new Error(error instanceof ApiError ? error.message : 'Login failed. Please try again.');
        }
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.username = user.username;
        token.accessToken = user.accessToken;
      }
      return token;
    },
    // The access token stays in the encrypted, HTTP-only cookie: it is
    // deliberately not copied to the session that browser code can read.
    session({ session, token }) {
      session.user.id = token.sub ?? '';
      session.user.role = token.role;
      session.user.username = token.username;
      return session;
    },
  },
};
