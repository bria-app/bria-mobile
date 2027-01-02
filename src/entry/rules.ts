export const isEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text.trim());
export const CODE = 6;

/** What is wrong with a new password, or null. The same rule as the server. */
export function weak(password: string): string | null {
  if (password.length < 8) return "Usa al menos 8 caracteres.";
  return /[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(password) && /\d/.test(password) ? null : "Combina letras y números.";
}

/** Where the eyes look, −1 to 1: they follow what is written until the line is full. */
export const gaze = (length: number) => Math.min(1, length / 22) * 2 - 1;
