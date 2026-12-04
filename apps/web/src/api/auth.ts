import {ForgotPasswordResponse, Session, type ForgotPasswordRequest, type LoginRequest, type SignupRequest, type UpdateProfileRequest} from '@oxygen-pm/shared';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {z} from 'zod';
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

export function signup(body: SignupRequest) {
  return apiRequest('/auth/signup', {method: 'POST', body, response: Session});
}

export function useSignup() {
  return useMutation({mutationFn: signup});
}

export function resendVerification(email: string) {
  return apiRequest('/auth/resend-verification', {method: 'POST', body: {email}, response: ForgotPasswordResponse});
}

export function useResendVerification() {
  return useMutation({mutationFn: resendVerification});
}

export function getSession() {
  return apiRequest('/auth/session', {response: Session});
}

export function useSession() {
  return useQuery({queryKey: ['session'], queryFn: getSession});
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateProfileRequest) => apiRequest('/auth/me', {method: 'PATCH', body, response: Session}),
    // The shell reads the name from the session.
    onSuccess: (session) => queryClient.setQueryData(['session'], session),
  });
}

export function logout() {
  return apiRequest('/auth/logout', {method: 'POST', response: z.undefined()});
}

export function useLogout() {
  return useMutation({mutationFn: logout});
}
