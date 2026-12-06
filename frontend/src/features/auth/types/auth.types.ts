export interface UserProfile {
  id:        string
  name:      string
  email:     string
  cpf:       string
  gender:    string
  currency:  string
  timezone:  string
  language:  string
  createdAt: string
  role:      'User' | 'Admin'
  avatarUrl: string | null
  // Opcionais: a API sempre envia; ficam opcionais para não quebrar quem monta um perfil à mão
  twoFactorEnabled?:       boolean
  twoFactorSetupRequired?: boolean
}

export interface AuthResponse {
  accessToken: string
  refreshToken: string
  tokenType: string
  expiresIn: number
  user: UserProfile
}

// Login de quem tem 2FA ativo: a API não devolve tokens, só um desafio a concluir com o código
export interface TwoFactorChallengeResponse {
  twoFactorRequired: true
  challengeToken:    string
}

export type LoginResponse = AuthResponse | TwoFactorChallengeResponse

export const isTwoFactorChallenge = (data: LoginResponse): data is TwoFactorChallengeResponse =>
  'twoFactorRequired' in data

export interface RegisterRequest {
  name:      string
  email:     string
  password:  string
  cpf:       string
  gender:    string
  currency?: string
  timezone?: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface UpdateProfileRequest {
  currency: string
  timezone: string
  language: string
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword:     string
  confirmPassword: string
} 

export interface ValidationErrorResponse {
  status: number
  message: string
  errors: Record<string, string[]>
}

export interface ForgotPasswordRequest {
  email: string
}

export interface ResetPasswordRequest {
  token:           string
  newPassword:     string
  confirmPassword: string
}