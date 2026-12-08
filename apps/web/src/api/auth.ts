import {
  ForgotPasswordResponse,
  ResetPasswordResponse,
  Session,
  SocialSignInResponse,
  type ForgotPasswordRequest,
  type LoginRequest,
  type OAuthProvider,
  type ResetPasswordRequest,
  type SignupRequest,
  type SocialSignInRequest,
  type UpdateProfileRequest,
} from '@oxygen-pm/shared';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {z} from 'zod';
import {apiRequest} from './client';

export function requestPasswordReset(body: ForgotPasswordRequest) {
  return apiRequest('/auth/forgot-password', {method: 'POST', body, response: ForgotPasswordResponse});
}

export function useRequestPasswordReset() {
  return useMutation({mutationFn: requestPasswordReset});
}

export function resetPassword(body: ResetPasswordRequest) {
  return apiRequest('/auth/reset-password', {method: 'POST', body, response: ResetPasswordResponse});
}

export function useResetPassword() {
  return useMutation({mutationFn: resetPassword});
}

export function login(body: LoginRequest) {
  return apiRequest('/auth/login', {method: 'POST', body, response: Session});
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: login,
    onSuccess: (session) => queryClient.setQueryData(['session'], session),
  });
}

export function useSocialSignIn() {
  return useMutation({
    mutationFn: (provider: OAuthProvider) => {
      // Both outcomes return to /login, which routes the new session or shows the error (OAuthReturn).
      const body: SocialSignInRequest = {provider, callbackURL: '/login?oauth=1', errorCallbackURL: '/login'};
      return apiRequest('/auth/sign-in/social', {method: 'POST', body, response: SocialSignInResponse});
    },
  });
}

export function signup(body: SignupRequest) {
  return apiRequest('/auth/signup', {method: 'POST', body, response: Session});
}

export function useSignup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: signup,
    onSuccess: (session) => queryClient.setQueryData(['session'], session),
  });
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

export function useSession({enabled = true}: {enabled?: boolean} = {}) {
  return useQuery({queryKey: ['session'], queryFn: getSession, enabled});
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
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.setQueryData(['session'], null);
      queryClient.removeQueries({queryKey: ['workspaces']});
    },
  });
}
