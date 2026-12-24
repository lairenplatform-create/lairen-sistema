import type { ReactNode } from 'react'
import type { Perfil } from '../api/tipos'

/** Sus pases: Nacional, Cónclave, el puesto en el último Nacional y el Clasificatorio gratis. */
export function Pases({ perfil, soyYo = false }: { perfil: Perfil; soyYo?: boolean }) {
  // el de una liga ya dice "Clasificado en…"
  const texto = (motivos: string[]) => (motivos.length ? `${motivos[0].startsWith('Clasificado') ? '' : 'Clasificado. '}${motivos.join(' · ')}.` : `Todavía no ${soyYo ? 'clasificaste' : 'clasificó'}.`)
  const n = perfil.nacional
  return (
    <ul aria-label="Clasificaciones" className="flex flex-col gap-0.5">
      <Renglon titulo={`Nacional ${perfil.temporada}`} activo={perfil.pasesNacional.length > 0}>{texto(perfil.pasesNacional)}</Renglon>
      <Renglon titulo="Cónclave" activo={perfil.pasesConclave.length > 0}>{texto(perfil.pasesConclave)}</Renglon>
      {n && (
        <Renglon titulo={n.evento} activo={n.posicion <= 2}>
          {n.posicion > 2 ? `${n.posicion}.º` : `${n.posicion === 1 ? 'Campeón' : 'Subcampeón'}. Inscripción gratis a los Regionales.`}
        </Renglon>
      )}
      {perfil.clasificatorioGratis && <Renglon titulo="Clasificatorio" activo>Pase gratis por ganar una Copa.</Renglon>}
    </ul>
  )
}

function Renglon({ titulo, activo, children }: { titulo: string; activo: boolean; children: ReactNode }) {
  return (
    <li className={`flex items-center gap-3 min-h-12 px-3.5 py-2 text-[15px] leading-5 ${activo ? 'bg-dorado-oscuro' : 'bg-surface-container-low'}`}>
      <span aria-hidden="true" className={`flex-none w-2.5 h-2.5 rounded-full ${activo ? 'bg-primary' : 'bg-outline/50'}`} />
      <span className={activo ? 'text-primary-fixed' : 'text-on-surface-variant'}><strong className="font-semibold text-on-surface">{titulo}:</strong> {children}</span>
    </li>
  )
}
