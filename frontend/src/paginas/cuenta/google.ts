// Entrar con Google: el ID de cliente sale de VITE_GOOGLE_CLIENT_ID (se lee en cada llamada para
// poder cambiarlo en los tests). Sin él, no aparece el botón.

export function clientIdGoogle(): string | undefined {
  const id = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
  return id?.trim() ? id.trim() : undefined
}
