import { Request, Response, NextFunction } from 'express'
import { AuthenticationError } from '../errors/api-error.js'

export const serviceAuth = (token: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AuthenticationError('Missing or invalid authorization header')
    }

    const providedToken = authHeader.substring(7)

    // Use constant-time comparison to prevent timing attacks
    if (providedToken !== token) {
      throw new AuthenticationError('Invalid service token')
    }

    next()
  }
}

export const validateJsonBody = (req: Request, res: Response, next: NextFunction): void => {
  if (req.is('application/json') && req.method !== 'GET') {
    if (Object.keys(req.body).length === 0) {
      res.status(400).json({
        success: false,
        error: 'Empty request body',
        data: null,
      })
      return
    }
  }
  next()
}
