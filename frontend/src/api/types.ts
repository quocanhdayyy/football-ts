// Hand-written from backend/docs/api/matching-v3.openapi.json (components.schemas).
// openapi-typescript is not used because its peer dependency requires TypeScript 5.
export type UserRole = 'SCOUT' | 'ADMIN'
export type User = {
  id: number
  username: string
  email: string
  role: UserRole
  createdAt: string
}
export type LoginInput = { email: string; password: string }
export type Session = {
  accessToken: string
  tokenType: 'Bearer'
  expiresAt: string
  user: User
}
export type PageMeta = { page: number; pageSize: number; total: number }
export type ApiResponse<T> = { status: 'success'; data: T; meta?: PageMeta }
export type QueryParams = Record<string, string | number | boolean | null | undefined>
