export type InvalidReason = 'empty' | 'duplicate' | 'format' | 'forbidden'

export interface KeyValueItem<T = string | ValueLink | FileRef> {
  id: string
  name: string
  value: T
  enabled?: boolean
  keyInvalidReasons?: InvalidReason[]
  valueInvalidReasons?: InvalidReason[]
}

// ссылка на значение из env / use case / ответа другого запроса
export type ValueLink =
  | { kind: 'env'; name: string }
  | { kind: 'usecase-var'; useCaseId: string; name: string }
  | { kind: 'response'; source: 'request' | 'point'; id: string; path: string } // JSONPath

// ссылка на файл (кросс-платформенно)
export type FileRef =
  | { kind: 'fsPath'; path: string } // Electron
  | { kind: 'blob'; blobId: string; name?: string; mime?: string } // Web/IndexedDB

// ==== REQUEST ====

export interface RequestFileV2 {
  schema: 'modus.request'
  version: 2

  id: string
  name: string
  description?: string

  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS'
  url: string // допускает {{vars}}

  pathParams?: Record<string, string | number | boolean | ValueLink>
  query?: KeyValueItem<string | ValueLink>[]
  headers?: KeyValueItem<string | ValueLink>[]

  auth?:
    | { type: 'none' }
    | { type: 'basic'; username: string | ValueLink; password: string | ValueLink }
    | { type: 'bearer'; token: string | ValueLink; prefix?: string }
    | { type: 'apiKey'; in: 'header' | 'query' | 'cookie'; name: string; value: string | ValueLink }
    | {
        type: 'oauth2'
        grant: 'client_credentials' | 'authorization_code' | 'password' | 'implicit'
        clientId?: string | ValueLink
        clientSecret?: string | ValueLink
        tokenUrl?: string
        authUrl?: string
        scopes?: string[]
        accessToken?: string | ValueLink
        refreshToken?: string | ValueLink
      }

  body?:
    | { kind: 'none' }
    | { kind: 'json'; value: unknown | ValueLink }
    | { kind: 'raw'; mime: string; text: string | ValueLink }
    | { kind: 'form-urlencoded'; fields: KeyValueItem<string | ValueLink>[] }
    | {
        kind: 'multipart'
        parts: (
          | (KeyValueItem<string | ValueLink> & { type?: 'field'; contentType?: string })
          | (KeyValueItem<FileRef> & { type: 'file'; contentType?: string })
        )[]
      }
    | {
        kind: 'graphql'
        query: string | ValueLink
        variables?: Record<string, unknown | ValueLink>
      }

  options?: {
    timeoutMs?: number
    followRedirects?: boolean
    maxRedirects?: number
    decompress?: boolean
    retry?: { attempts: number; backoffMs?: number; statuses?: number[]; networkErrors?: boolean }
    proxy?: {
      protocol?: 'http' | 'https' | 'socks'
      host: string
      port: number
      username?: string
      password?: string
    }
    tls?: { rejectUnauthorized?: boolean; caPath?: string; certPath?: string; keyPath?: string }
    cachePolicy?: 'default' | 'no-store' | 'reload' | 'no-cache' | 'force-cache' | 'only-if-cached'
    queryArrayFormat?: 'repeat' | 'brackets' | 'indices' | 'comma'
  }

  variables?: Record<string, string | number | boolean>
  scripts?: { preRequest?: string; postResponse?: string; tests?: string }
  tags?: string[]

  createdAt: number
  updatedAt: number
}

// ==== DOCS ====

export interface DocsFileV1 {
  schema: 'modus.doc'
  version: 1

  id: string
  name: string
  description?: string

  // содержимое документа
  content: {
    kind: 'markdown' | 'plaintext'
    text: string // сырой MD/текст
  }

  // опционально: вложения (скриншоты, файлы)
  attachments?: FileRef[]

  // метаданные/теги
  tags?: string[]

  createdAt: number
  updatedAt: number
}
