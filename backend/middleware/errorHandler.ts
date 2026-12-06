import type { NextFunction, Request, Response } from 'express';

interface HttpError extends Error {
  status?: number;
  statusCode?: number;
}

const errorHandler = (
  err: HttpError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  console.error('🔴 Error:', err.stack || err);

  const status = err.status || err.statusCode || 500;
  const isProd = process.env.NODE_ENV === 'production';
  const message =
    status >= 500 && isProd ? 'Internal Server Error' : err.message || 'Internal Server Error';

  res.status(status).json({
    success: false,
    message,
  });
};

export default errorHandler;
