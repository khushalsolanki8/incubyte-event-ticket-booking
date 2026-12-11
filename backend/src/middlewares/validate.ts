import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';

export const validateBody = <T>(schema: ZodType<T>) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.body = schema.parse(req.body);
    next();
  };
};

export const validateParams = <T extends Record<string, string>>(
  schema: ZodType<T>,
) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.params = schema.parse(req.params);
    next();
  };
};
