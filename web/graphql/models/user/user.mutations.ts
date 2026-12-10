import bcrypt from 'bcryptjs';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { createHash, randomBytes } from 'crypto';
import {
  sendPasswordResetEmail,
  sendEmailChangeVerification,
  sendPasswordChangedNotice,
  sendEmailChangedNotice,
} from '../../../src/lib/email';
import { isPasswordValid, isUsernameValid } from '../../../src/lib/validation';
import { enforceRateLimit } from '../../../src/lib/rateLimit';
import { GraphQLError } from 'graphql';
import { Prisma, User } from '../../../prisma/generated/prisma/client';
import { builder, prisma } from '../../builder';
import { signToken } from '../../../src/lib/jwt';
import { AuthPayloadRef } from './index';

const GOOGLE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/oauth2/v3/certs'),
);

// Tentativi falliti tollerati su un singolo OTP prima di invalidarlo (E07/E10).
const MAX_OTP_ATTEMPTS = 5;
// Validità di OTP di recupero password e di cambio email (E07/E10): 15 minuti, non più 1 ora.
const OTP_VALIDITY_MS = 15 * 60 * 1000;

async function makeAuthPayload(user: User) {
  const accessToken = await signToken(user.id, user.email);
  const refreshToken = await signToken(user.id, user.email);
  return { accessToken, refreshToken, user };
}

function requireAuth(userId: string | null): asserts userId is string {
  if (!userId) {
    throw new GraphQLError('Non autenticato.', { extensions: { code: 'UNAUTHENTICATED' } });
  }
}

builder.mutationField('registerWithCredentials', (t) =>
  t.field({
    type: AuthPayloadRef,
    args: {
      email: t.arg.string({ required: true }),
      password: t.arg.string({ required: true }),
      username: t.arg.string({ required: true }),
    },
    resolve: async (_root, { email, password, username }) => {
      if (!isUsernameValid(username)) {
        throw new GraphQLError('Username must be at least 3 characters.', {
          extensions: { code: 'USERNAME_TOO_SHORT' },
        });
      }
      if (!isPasswordValid(password)) {
        throw new GraphQLError('Password must be at least 8 characters.', {
          extensions: { code: 'WEAK_PASSWORD' },
        });
      }
      const passwordHash = await bcrypt.hash(password, 12);
      try {
        const user = await prisma.user.create({ data: { email, username, passwordHash } });
        return makeAuthPayload(user);
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
          throw new GraphQLError('Email or username already in use.', {
            extensions: { code: 'EMAIL_OR_USERNAME_TAKEN' },
          });
        }
        throw e;
      }
    },
  }),
);

builder.mutationField('loginWithCredentials', (t) =>
  t.field({
    type: AuthPayloadRef,
    args: {
      identifier: t.arg.string({ required: true }),
      password: t.arg.string({ required: true }),
    },
    resolve: async (_root, { identifier, password }, ctx) => {
      await enforceRateLimit(`login:ip:${ctx.ip}`, 20);
      await enforceRateLimit(`login:id:${identifier}`, 10);

      const user = await prisma.user.findFirst({
        where: { OR: [{ email: identifier }, { username: identifier }] },
      });
      if (!user?.passwordHash) {
        throw new GraphQLError('Invalid credentials.', { extensions: { code: 'INVALID_CREDENTIALS' } });
      }
      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        throw new GraphQLError('Invalid credentials.', { extensions: { code: 'INVALID_CREDENTIALS' } });
      }
      return makeAuthPayload(user);
    },
  }),
);

builder.mutationField('loginWithGoogle', (t) =>
  t.field({
    type: AuthPayloadRef,
    args: { idToken: t.arg.string({ required: true }) },
    resolve: async (_root, { idToken }) => {
      let payload: Record<string, unknown>;
      try {
        const result = await jwtVerify(idToken, GOOGLE_JWKS, {
          issuer: ['https://accounts.google.com', 'accounts.google.com'],
          audience: process.env.GOOGLE_CLIENT_ID,
        });
        payload = result.payload as Record<string, unknown>;
      } catch {
        throw new GraphQLError('Invalid Google token.', { extensions: { code: 'INVALID_GOOGLE_TOKEN' } });
      }

      const email = payload.email as string;
      const name = payload.name as string | undefined;
      const picture = payload.picture as string | undefined;

      const user = await prisma.user.upsert({
        where: { email },
        create: {
          email,
          username: name?.replace(/\s+/g, '').toLowerCase() ?? email.split('@')[0],
          avatarUrl: picture ?? null,
          passwordHash: await bcrypt.hash(randomBytes(32).toString('hex'), 12),
        },
        update: { avatarUrl: picture ?? undefined },
      });

      return makeAuthPayload(user);
    },
  }),
);

builder.mutationField('requestPasswordReset', (t) =>
  t.field({
    type: 'Boolean',
    args: {
      email: t.arg.string({ required: true }),
    },
    resolve: async (_root, { email }, ctx) => {
      await enforceRateLimit(`reset-request:ip:${ctx.ip}`, 10);
      await enforceRateLimit(`reset-request:email:${email}`, 5);

      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) return true; // nessuna info leak sull'esistenza dell'account

      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const tokenHash = createHash('sha256').update(otp).digest('hex');
      const expiry = new Date(Date.now() + OTP_VALIDITY_MS);

      await prisma.user.update({
        where: { email },
        data: {
          resetPasswordToken: tokenHash,
          resetPasswordTokenExpiry: expiry,
          resetPasswordAttempts: 0,
        },
      });

      await sendPasswordResetEmail(email, otp, user.language);
      return true;
    },
  }),
);

builder.mutationField('resetPassword', (t) =>
  t.field({
    type: 'Boolean',
    args: {
      email: t.arg.string({ required: true }),
      otp: t.arg.string({ required: true }),
      newPassword: t.arg.string({ required: true }),
    },
    resolve: async (_root, { email, otp, newPassword }, ctx) => {
      await enforceRateLimit(`reset-confirm:ip:${ctx.ip}`, 20);

      const user = await prisma.user.findUnique({ where: { email } });

      if (!user?.resetPasswordToken || !user.resetPasswordTokenExpiry || user.resetPasswordTokenExpiry < new Date()) {
        throw new GraphQLError('Invalid or expired code.', {
          extensions: { code: 'INVALID_OTP' },
        });
      }

      const tokenHash = createHash('sha256').update(otp).digest('hex');
      if (tokenHash !== user.resetPasswordToken) {
        const attempts = user.resetPasswordAttempts + 1;
        if (attempts >= MAX_OTP_ATTEMPTS) {
          await prisma.user.update({
            where: { email },
            data: { resetPasswordToken: null, resetPasswordTokenExpiry: null, resetPasswordAttempts: 0 },
          });
          throw new GraphQLError('Too many wrong attempts. Request a new code.', {
            extensions: { code: 'TOO_MANY_ATTEMPTS' },
          });
        }
        await prisma.user.update({ where: { email }, data: { resetPasswordAttempts: attempts } });
        throw new GraphQLError('Invalid or expired code.', {
          extensions: { code: 'INVALID_OTP' },
        });
      }

      if (!isPasswordValid(newPassword)) {
        throw new GraphQLError('Password must be at least 8 characters.', {
          extensions: { code: 'WEAK_PASSWORD' },
        });
      }

      const passwordHash = await bcrypt.hash(newPassword, 12);
      await prisma.user.update({
        where: { email },
        data: {
          passwordHash,
          resetPasswordToken: null,
          resetPasswordTokenExpiry: null,
          resetPasswordAttempts: 0,
        },
      });

      try {
        // Avviso best-effort: un SMTP irraggiungibile non deve bloccare il reset.
        await sendPasswordChangedNotice(email, user.language);
      } catch {
        // ignorato di proposito
      }

      return true;
    },
  }),
);

builder.mutationField('changePassword', (t) =>
  t.field({
    type: 'Boolean',
    args: {
      oldPassword: t.arg.string({ required: true }),
      newPassword: t.arg.string({ required: true }),
    },
    resolve: async (_root, { oldPassword, newPassword }, ctx) => {
      requireAuth(ctx.userId);
      const user = await prisma.user.findUnique({ where: { id: ctx.userId } });
      if (!user?.passwordHash) {
        throw new GraphQLError('Invalid current password.', { extensions: { code: 'INVALID_CREDENTIALS' } });
      }
      const valid = await bcrypt.compare(oldPassword, user.passwordHash);
      if (!valid) {
        throw new GraphQLError('Invalid current password.', { extensions: { code: 'INVALID_CREDENTIALS' } });
      }
      if (!isPasswordValid(newPassword)) {
        throw new GraphQLError('Password must be at least 8 characters.', {
          extensions: { code: 'WEAK_PASSWORD' },
        });
      }
      const passwordHash = await bcrypt.hash(newPassword, 12);
      await prisma.user.update({ where: { id: ctx.userId }, data: { passwordHash } });

      try {
        // Avviso best-effort: un SMTP irraggiungibile non deve bloccare il cambio password.
        await sendPasswordChangedNotice(user.email, user.language);
      } catch {
        // ignorato di proposito
      }

      return true;
    },
  }),
);

builder.mutationField('requestEmailChange', (t) =>
  t.field({
    type: 'Boolean',
    args: {
      newEmail: t.arg.string({ required: true }),
    },
    resolve: async (_root, { newEmail }, ctx) => {
      requireAuth(ctx.userId);
      const existing = await prisma.user.findUnique({ where: { email: newEmail } });
      if (existing && existing.id !== ctx.userId) {
        throw new GraphQLError('Email already in use.', { extensions: { code: 'EMAIL_TAKEN' } });
      }

      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const tokenHash = createHash('sha256').update(otp).digest('hex');
      const expiry = new Date(Date.now() + OTP_VALIDITY_MS);

      const user = await prisma.user.update({
        where: { id: ctx.userId },
        data: {
          pendingEmail: newEmail,
          emailChangeToken: tokenHash,
          emailChangeTokenExpiry: expiry,
          emailChangeAttempts: 0,
        },
      });

      await sendEmailChangeVerification(newEmail, otp, user.language);
      return true;
    },
  }),
);

builder.mutationField('confirmEmailChange', (t) =>
  t.prismaField({
    type: 'User',
    args: {
      otp: t.arg.string({ required: true }),
    },
    resolve: async (query, _root, { otp }, ctx) => {
      requireAuth(ctx.userId);
      const user = await prisma.user.findUnique({ where: { id: ctx.userId } });

      if (
        !user?.pendingEmail ||
        !user.emailChangeToken ||
        !user.emailChangeTokenExpiry ||
        user.emailChangeTokenExpiry < new Date()
      ) {
        throw new GraphQLError('Invalid or expired code.', {
          extensions: { code: 'INVALID_OTP' },
        });
      }

      const tokenHash = createHash('sha256').update(otp).digest('hex');
      if (tokenHash !== user.emailChangeToken) {
        const attempts = user.emailChangeAttempts + 1;
        if (attempts >= MAX_OTP_ATTEMPTS) {
          await prisma.user.update({
            where: { id: ctx.userId },
            data: { pendingEmail: null, emailChangeToken: null, emailChangeTokenExpiry: null, emailChangeAttempts: 0 },
          });
          throw new GraphQLError('Too many wrong attempts. Request a new code.', {
            extensions: { code: 'TOO_MANY_ATTEMPTS' },
          });
        }
        await prisma.user.update({ where: { id: ctx.userId }, data: { emailChangeAttempts: attempts } });
        throw new GraphQLError('Invalid or expired code.', {
          extensions: { code: 'INVALID_OTP' },
        });
      }

      const updated = await prisma.user.update({
        ...query,
        where: { id: ctx.userId },
        data: {
          email: user.pendingEmail,
          pendingEmail: null,
          emailChangeToken: null,
          emailChangeTokenExpiry: null,
          emailChangeAttempts: 0,
        },
      });

      try {
        // Avviso best-effort al vecchio indirizzo: un SMTP irraggiungibile non deve bloccare il cambio.
        await sendEmailChangedNotice(user.email, user.pendingEmail, user.language);
      } catch {
        // ignorato di proposito
      }

      return updated;
    },
  }),
);

builder.mutationField('logout', (t) =>
  t.field({
    type: 'Boolean',
    // Il client rimuove il token localmente — nessuna sessione server-side da invalidare
    resolve: () => true,
  }),
);
