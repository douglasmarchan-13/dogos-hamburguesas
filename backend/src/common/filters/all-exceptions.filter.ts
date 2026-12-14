import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';
import { DomainError } from '../errors/domain.error';

interface ErrorBody {
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
}

/** Respuesta de error uniforme para toda la API. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const { status, error, message } = this.resolve(exception);

    if (status >= 500) this.logger.error(exception instanceof Error ? exception.stack : String(exception));

    const body: ErrorBody = { statusCode: status, error, message, path: request.url, timestamp: new Date().toISOString() };
    response.status(status).json(body);
  }

  private resolve(exception: unknown): { status: number; error: string; message: string | string[] } {
    if (exception instanceof HttpException) {
      const res = exception.getResponse();
      const message = typeof res === 'string' ? res : ((res as { message?: string | string[] }).message ?? exception.message);
      return { status: exception.getStatus(), error: exception.name, message };
    }
    if (exception instanceof DomainError) {
      return { status: HttpStatus.UNPROCESSABLE_ENTITY, error: exception.code, message: exception.message };
    }
    if (exception instanceof QueryFailedError) {
      const code = (exception as QueryFailedError & { code?: string }).code;
      if (code === '23505') return { status: HttpStatus.CONFLICT, error: 'Conflict', message: 'El registro ya existe' };
      if (code === '23503')
        return { status: HttpStatus.CONFLICT, error: 'Conflict', message: 'El registro está relacionado con otros datos' };
      if (code === '23514') return { status: HttpStatus.BAD_REQUEST, error: 'BadRequest', message: 'Datos fuera de rango' };
    }
    return { status: HttpStatus.INTERNAL_SERVER_ERROR, error: 'InternalServerError', message: 'Error interno del servidor' };
  }
}
