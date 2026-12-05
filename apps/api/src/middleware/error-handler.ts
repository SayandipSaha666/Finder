import { Request, Response, NextFunction } from 'express'
import { ApiError } from '../errors/api-error.js'
import { logger } from '../config/logger.js'

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Log the error with context
  if (err instanceof ApiError) {
    logger.warn(`API Error (${err.statusCode}): ${err.message}`)
  } else {
    logger.error(`Unexpected error: ${err.message}`)
  }

  // Handle Prisma validation errors
  if (err.name === 'ValidationError') {
    res.status(400).json({
      success: false,
      error: 'Validation failed',
      data: null,
    })
    return
  }

  // Handle Prisma record not found
  if (err.name === 'PrismaClientValidationError' || err.name === 'RecordNotFoundError') {
    res.status(404).json({
      success: false,
      error: 'Resource not found',
      data: null,
    })
    return
  }

  // Handle API errors
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      success: false,
      error: err.message,
      data: null,
    })
    return
  }

  // Handle all other errors (500)
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    data: null,
  })
}
