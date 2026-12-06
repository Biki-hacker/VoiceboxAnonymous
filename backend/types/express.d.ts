import type { UserDocument } from '../models/User';

export interface ValidatedEmailEntry {
  email: string;
  normalizedEmail: string;
  verificationToken: string;
  isVerified: boolean;
  addedAt: Date;
}

declare global {
  namespace Express {
    interface Request {
      user?: UserDocument;
      token?: string;
      validatedEmails?: ValidatedEmailEntry[];
      validatedQuery?: Record<string, string>;
    }
  }
}
