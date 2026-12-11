export type AppErrorCode =
  | 'VALIDATION'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'CONFIG'
  | 'INTERNAL'

const STATUS: Record<AppErrorCode, number> = {
  VALIDATION: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  CONFIG: 500,
  INTERNAL: 500,
}

export class AppError extends Error {
  readonly code: AppErrorCode
  readonly status: number
  readonly retryAfter?: number

  constructor(code: AppErrorCode, message: string, options?: { retryAfter?: number; cause?: unknown }) {
    super(message, { cause: options?.cause })
    this.name = 'AppError'
    this.code = code
    this.status = STATUS[code]
    this.retryAfter = options?.retryAfter
  }
}

export function isAppError(e: unknown): e is AppError {
  return e instanceof AppError
}

/** Mensagens em português para os erros levantados pelas funções SQL. */
const DB_MESSAGES: Record<string, [AppErrorCode, string]> = {
  ALREADY_RESERVED: ['CONFLICT', 'Este presente acabou de ser marcado como comprado por outra pessoa.'],
  PRODUCT_UNAVAILABLE: ['CONFLICT', 'Este presente não está disponível no momento.'],
  PRODUCT_NOT_FOUND: ['NOT_FOUND', 'Presente não encontrado.'],
  BUYER_NOT_FOUND: ['UNAUTHORIZED', 'Código inválido.'],
  BUYER_INACTIVE: ['FORBIDDEN', 'Este código está desativado. Fale com a dona da lista.'],
  RESERVATION_NOT_FOUND: ['NOT_FOUND', 'Reserva não encontrada ou já liberada.'],
  CATEGORY_NOT_FOUND: ['NOT_FOUND', 'Categoria não encontrada.'],
  INVALID_REASSIGN: ['VALIDATION', 'Escolha outra categoria para receber os produtos.'],
  SUBCATEGORY_MISMATCH: ['VALIDATION', 'A subcategoria não pertence à categoria escolhida.'],
}

interface DbErrorLike {
  message?: string
  code?: string
  details?: string | null
}

export function fromDbError(error: DbErrorLike | null | undefined, fallback = 'Erro ao acessar o banco de dados.'): AppError {
  const message = error?.message ?? ''
  for (const [key, [code, text]] of Object.entries(DB_MESSAGES)) {
    if (message.includes(key)) return new AppError(code, text, { cause: error })
  }
  if (error?.code === '23505') return new AppError('CONFLICT', 'Já existe um registro com esses dados.', { cause: error })
  if (error?.code === '23503') return new AppError('CONFLICT', 'Este registro está em uso e não pode ser removido.', { cause: error })
  if (error?.code === '23514') return new AppError('VALIDATION', 'Dados fora do formato permitido.', { cause: error })
  return new AppError('INTERNAL', fallback, { cause: error })
}
