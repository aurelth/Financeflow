import type { AuthResponse } from '@/features/auth/types/auth.types'

export interface TwoFactorStatus {
  enabled:                boolean
  recoveryCodesRemaining: number
  required:               boolean
  available:              boolean
}

export interface TwoFactorSetup {
  secret:     string
  otpAuthUri: string
}

export interface EnableTwoFactorResult {
  recoveryCodes: string[]
  auth:          AuthResponse
}

export interface RecoveryCodesResult {
  recoveryCodes: string[]
}

// Senha atual + código (do app ou de recuperação): exigidos para desativar e para gerar novos códigos
export interface TwoFactorConfirmRequest {
  password: string
  code:     string
}

export interface VerifyTwoFactorRequest {
  challengeToken: string
  code:           string
}
