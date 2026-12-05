import { Request, Response, NextFunction } from 'express'
import { ZodError, ZodSchema } from 'zod'
import { ValidationError } from '../errors/api-error.js'

interface ZodErrorWithIssues {
  issues: Array<{ path: string[]; message: string; code: string }>
}

export const validate =
  (schema: ZodSchema) =>
  (req: Request, res: Response, next: NextFunction): void => {
    try {
      schema.parse({
        body: req.body,
        query: req.query,
        params: req.params,
      })
      next()
    } catch (err) {
      if (err instanceof ZodError) {
        const zodErr = err as ZodErrorWithIssues
        const details = zodErr.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
          code: i.code,
        }))
        throw new ValidationError('Validation failed', details)
      }
      next(err)
    }
  }
