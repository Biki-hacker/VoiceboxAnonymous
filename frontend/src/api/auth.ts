// src/api/auth.ts
import API from './axios';

export interface VerifyEmployeePayload {
  email?: string;
  organizationId?: string;
  token?: string;
  verificationData?: Record<string, string>;
  [key: string]: unknown;
}

export const verifyEmployee = async <TResponse = Record<string, unknown>>(
  data: VerifyEmployeePayload
): Promise<TResponse> => {
  const res = await API.post<TResponse>('/auth/verify', data);
  return res.data;
};
