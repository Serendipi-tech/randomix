/** Stesso vincolo imposto lato client in mobile/src/utils/passwordStrength.ts: minimo 8 caratteri. */
export function isPasswordValid(password: string): boolean {
  return password.length >= 8;
}

/** Stesso vincolo imposto lato client in mobile/src/utils/useSignupForm.ts: minimo 3 caratteri. */
export function isUsernameValid(username: string): boolean {
  return username.trim().length >= 3;
}
