import type { Perfil } from '../../api/tipos'
import { cuantas, titulosDe, unir, type Titulo } from '../../torneo/titulos'
import { Vacio } from '../../ui/Estados'
import { Marco } from './hojas'

/** Mi vitrina: mi título más grande bajo el arco y el resto en los estantes. */
export function Vitrina({ perfil }: { perfil: Perfil }) {
  const { torneos, ligas } = titulosDe(perfil.historial)
  const [mejor, ...resto] = [...torneos, ...ligas]
  if (!mejor) return <Marco titulo="Mi vitrina" volver="/cuenta"><Vacio titulo="Todavía no ganaste ningún torneo" /></Marco>
  return (
    <Marco titulo="Mi vitrina" ancha volver="/cuenta"
      bajada={`Ganaste ${unir([cuantas(torneos.length, 'torneo', 'torneos'), cuantas(ligas.length, 'fecha de liga', 'fechas de liga')])}.`}>
      <div className="flex flex-col gap-7.5 lg:gap-9.5 px-3 pt-5.5 pb-6.5 lg:px-9 lg:py-8 bg-gradient-to-b from-[#1d160b] to-[#0e0b08] border-[1.5px] border-[#8a6a2f] shadow-[inset_0_0_0_4px_#120d06,inset_0_0_0_5px_#8a6a2f]">
        <section aria-label="Tu título más grande">
          <div className="relative w-full max-w-90 mx-auto">
            <img src="/trofeos/vitrina.svg" alt="" className="block w-full" />
            <img src={`/trofeos/${mejor.trofeo}.webp`} alt="" className="absolute left-1/2 top-[32%] w-[44%] -translate-x-1/2 drop-shadow-[0_0_22px_rgba(255,206,120,0.55)]" />
          </div>
          <p className="pt-4 pb-1 text-center">
            <span className="block text-[13px] leading-[18px] text-on-surface-variant">Tu título más grande</span>
            <strong className="block pt-0.5 font-headline-lg text-[32px] leading-[1.1] font-semibold text-primary">{mejor.nombre}</strong>
            <span className="block pt-1 text-[15px] leading-5">{mejor.edicion}</span>
          </p>
        </section>
        <Estante titulo="Torneos" titulos={resto.filter((t) => t.trofeo !== 'liga')} />
        <Estante titulo="Ligas" titulos={resto.filter((t) => t.trofeo === 'liga')} />
      </div>
    </Marco>
  )
}

/** Los estantes se completan con huecos: de a 3 en el celular y de a 4 en la compu. */
function Estante({ titulo, titulos }: { titulo: string; titulos: Titulo[] }) {
  if (titulos.length === 0) return null
  const huecos = (porFila: number) => (porFila - (titulos.length % porFila)) % porFila
  return (
    <section aria-label={titulo} className="flex flex-col gap-1.5">
      <h2 className="text-center font-headline-md text-[23px] lg:text-[26px] leading-[1.2] font-semibold">{titulo}</h2>
      <ul className="grid grid-cols-3 lg:grid-cols-4 gap-y-3.5">
        {titulos.map((t) => (
          <li key={t.eventoId} className="min-w-0 text-center">
            <span className="flex items-end justify-center h-23 lg:h-29 pb-1.5 bg-[radial-gradient(49%_85%_at_50%_100%,rgba(252,192,96,0.34),transparent)]">
              <img src={`/trofeos/${t.trofeo}.webp`} alt="" className="w-18 h-18 lg:w-24 lg:h-24 object-contain drop-shadow-[0_5px_5px_rgba(0,0,0,0.6)]" />
            </span>
            <Tabla />
            <span className="block pt-2.5 px-1 text-[13px] leading-[17px] font-semibold text-balance">{t.nombre}</span>
            <span className="block pt-px px-1 text-xs leading-[17px] text-on-surface-variant">{t.edicion}</span>
          </li>
        ))}
        {[0, 1, 2].map((i) => (i < huecos(3) || i < huecos(4)) && (
          <li key={`hueco-${i}`} aria-hidden="true" className={`${i < huecos(3) ? '' : 'max-lg:hidden'} ${i < huecos(4) ? '' : 'lg:hidden'}`}>
            <span className="flex items-end justify-center h-23 lg:h-29 pb-1.5">
              <span className="w-11.5 h-14.5 border-[1.5px] border-dashed border-b-0 border-[#6b5836] rounded-t-full" />
            </span>
            <Tabla />
          </li>
        ))}
      </ul>
    </section>
  )
}

const Tabla = () => <span aria-hidden="true" className="block h-3 bg-[linear-gradient(#f3cf8b_0_2px,#8a6a2f_2px,#4a3813_11px)] shadow-[0_10px_12px_-4px_rgba(0,0,0,0.75)]" />
