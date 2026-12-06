import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { createClient, type SupabaseClient, type User as SupabaseUser } from '@supabase/supabase-js';
import User, { type UserDocument } from '../models/User';

let cachedAnonClient: SupabaseClient | null = null;
let cachedAdminClient: SupabaseClient | null = null;

export const getSupabaseAnonClient = (): SupabaseClient => {
  if (!cachedAnonClient) {
    cachedAnonClient = createClient(
      process.env.SUPABASE_URL || '',
      process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_KEY || ''
    );
  }
  return cachedAnonClient;
};

export const getSupabaseAdminClient = (): SupabaseClient | null => {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }
  if (!cachedAdminClient) {
    cachedAdminClient = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );
  }
  return cachedAdminClient;
};

export const hashToken = (token: string): string =>
  crypto.createHash('sha256').update(String(token)).digest('hex');

export const getAccessSecret = (): string => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }
  return process.env.JWT_SECRET;
};

export const getRefreshSecret = (): string => {
  if (process.env.REFRESH_TOKEN_SECRET) {
    return process.env.REFRESH_TOKEN_SECRET;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('REFRESH_TOKEN_SECRET must be configured in production');
  }
  return `${getAccessSecret()}_refresh`;
};

export const getRefreshCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  maxAge: 30 * 24 * 60 * 60 * 1000,
});

export const getClearCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
});

export const issueTokensForUser = async (
  user: Pick<UserDocument, '_id' | 'role'>
): Promise<{ accessToken: string; refreshToken: string }> => {
  const accessToken = jwt.sign(
    { userId: user._id.toString(), role: user.role, jti: crypto.randomUUID() },
    getAccessSecret(),
    { expiresIn: '1h', algorithm: 'HS256' }
  );

  const refreshToken = jwt.sign(
    { userId: user._id.toString(), jti: crypto.randomUUID() },
    getRefreshSecret(),
    { expiresIn: '30d', algorithm: 'HS256' }
  );

  await User.updateOne(
    { _id: user._id },
    { $set: { refreshTokenHash: hashToken(refreshToken) } }
  ).exec();

  return { accessToken, refreshToken };
};

export const verifySupabaseAccessToken = async (
  supabaseToken: string
): Promise<SupabaseUser | null> => {
  const supabase = getSupabaseAnonClient();
  const result = await supabase.auth.getUser(supabaseToken);
  return result?.data?.user || null;
};

export const verifyPendingSupabaseUser = async ({
  email,
  supabaseUserId,
}: {
  email: string;
  supabaseUserId?: string;
}): Promise<SupabaseUser | null> => {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;

  const normalized = email.toLowerCase();
  if (supabaseUserId) {
    const { data, error } = await admin.auth.admin.getUserById(supabaseUserId);
    if (error || !data?.user) return null;
    return data.user.email?.toLowerCase() === normalized ? data.user : null;
  }

  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error || !Array.isArray(data?.users)) return null;
  return data.users.find((u) => u.email?.toLowerCase() === normalized) || null;
};
