import {ForgotPasswordResponse, type ForgotPasswordRequest} from '@oxygen-pm/shared';
import {useMutation} from '@tanstack/react-query';
import {apiRequest} from './client';

export function requestPasswordReset(body: ForgotPasswordRequest) {
  return apiRequest('/auth/forgot-password', {method: 'POST', body, response: ForgotPasswordResponse});
}

export function useRequestPasswordReset() {
  return useMutation({mutationFn: requestPasswordReset});
}
