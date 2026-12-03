import {ForgotPasswordResponse, Session, type ForgotPasswordRequest, type LoginRequest} from '@oxygen-pm/shared';
import {useMutation} from '@tanstack/react-query';
import {apiRequest} from './client';

export function requestPasswordReset(body: ForgotPasswordRequest) {
  return apiRequest('/auth/forgot-password', {method: 'POST', body, response: ForgotPasswordResponse});
}

export function useRequestPasswordReset() {
  return useMutation({mutationFn: requestPasswordReset});
}

export function login(body: LoginRequest) {
  return apiRequest('/auth/login', {method: 'POST', body, response: Session});
}

export function useLogin() {
  return useMutation({mutationFn: login});
}
