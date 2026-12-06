export interface DecodedJwtPayload {
  userId?: string;
  user?: {
    _id?: string;
  };
  sub?: string;
  [key: string]: unknown;
}

/**
 * Safely decodes the payload segment of a JWT without throwing on malformed tokens.
 */
export const decodeJwtPayload = (jwtToken: string): DecodedJwtPayload | null => {
  try {
    const base64Url = jwtToken.split('.')[1];
    if (!base64Url) return null;

    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );

    return JSON.parse(jsonPayload) as DecodedJwtPayload;
  } catch (err: unknown) {
    console.error('Error decoding JWT:', err);
    return null;
  }
};
