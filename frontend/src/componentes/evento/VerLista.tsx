// Una deck list tal cual la pegó el jugador (B8), plegada: la ven el juez y el rival.

export function VerLista({ titulo, lista }: { titulo: string; lista: string }) {
  return (
    <details className="basis-full">
      <summary className="cursor-pointer font-body-sm text-body-sm text-secondary">{titulo}</summary>
      <pre className="mt-1 p-space-sm bg-surface-container-lowest font-body-sm text-body-sm text-on-surface whitespace-pre-wrap">{lista}</pre>
    </details>
  )
}
