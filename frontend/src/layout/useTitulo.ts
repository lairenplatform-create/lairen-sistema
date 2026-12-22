import { useEffect } from 'react'
import { useParams } from 'react-router'

/** Título de la pestaña del navegador. */
export function useTitulo(titulo: string | undefined) {
  useEffect(() => {
    document.title = titulo ? `${titulo} · Lairen La Historia` : 'Lairen La Historia'
  }, [titulo])
}

/** Id numérico de la URL (/jugadores/:id), o undefined si no es un entero positivo. */
export function useIdParam(nombre: string): number | undefined {
  const n = Number(useParams()[nombre])
  return Number.isInteger(n) && n > 0 ? n : undefined
}
