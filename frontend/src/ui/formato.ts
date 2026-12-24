// Formatos para mostrar datos (siempre en español de Argentina).

/** 0.684 → "68,4"; null → "—". El back manda el dato de oponente entre 0 y 1. */
export function porcentaje(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '—'
  return (valor * 100).toFixed(1).replace('.', ',')
}

/** "Rodrigo Alarcón" → "Rodrigo A." (para tarjetas angostas en mobile). */
export function nombreCorto(nombre: string): string {
  const partes = nombre.trim().split(/\s+/)
  if (partes.length < 2) return nombre
  return `${partes[0]} ${partes[partes.length - 1][0]}.`
}

/** Inicial para el avatar del jugador. */
export function inicial(nombre: string): string {
  return nombre.trim().charAt(0).toUpperCase() || '?'
}

/** Hace cuánto pasó algo: "recién", "hace 4 min", "hace 2 h". */
export function haceCuanto(momento: number, ahora = Date.now()): string {
  const minutos = Math.floor((ahora - momento) / 60_000)
  if (minutos < 1) return 'recién'
  if (minutos < 60) return `hace ${minutos} min`
  const horas = Math.floor(minutos / 60)
  if (horas < 24) return `hace ${horas} h`
  return `hace ${Math.floor(horas / 24)} d`
}

const ZONA = 'America/Argentina/Buenos_Aires'

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/** Inicio de un evento en hora argentina: { dia: "Jueves", evento: "04/12", hora: "19:00", semana: "Jue", numero: "4", mes: "dic", largo: "Jueves 4 de diciembre" }. */
export function momentoArgentina(instante: string) {
  const d = new Date(instante)
  const parte = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('es-AR', { ...o, timeZone: ZONA })
  const dia = mayuscula(parte({ weekday: 'long' }))
  return {
    dia,
    semana: dia.slice(0, 3),
    numero: parte({ day: 'numeric' }),
    mes: parte({ month: 'long' }).slice(0, 3),
    largo: `${dia} ${parte({ day: 'numeric' })} de ${parte({ month: 'long' })}`,
    evento: d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', timeZone: ZONA }),
    anio: parte({ year: 'numeric' }),
    hora: d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONA }),
  }
}

/** 1 → "I", 4 → "IV" (posiciones de la tabla de tienda, como en Stitch). */
export function romano(n: number): string {
  const valores: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
    [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
  let resto = n
  let texto = ''
  for (const [valor, letra] of valores) {
    while (resto >= valor) {
      texto += letra
      resto -= valor
    }
  }
  return texto
}

/** "2026-11-24" → "lun 24/11". */
export function diaCorto(dia: string | null): string {
  if (!dia) return ''
  const [a, m, d] = dia.split('-').map(Number)
  const evento = new Date(a, m - 1, d)
  const semana = evento.toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', '')
  return `${semana} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
}

/** "2026-10-13" → "13 oct" (o "13 oct 2026"). */
export function diaMes(dia: string | null, conAnio = false): string {
  if (!dia) return ''
  const [a, m, d] = dia.split('-').map(Number)
  const mes = new Date(a, m - 1, d).toLocaleDateString('es-AR', { month: 'long' }).slice(0, 3)
  return `${d} ${mes}${conAnio ? ` ${a}` : ''}`
}

/** Un día ("2026-10-13") o un instante: "13 de octubre", con el año si no es el actual. */
export function delDia(cuando: string): string {
  const d = new Date(cuando.length === 10 ? `${cuando}T12:00:00-03:00` : cuando)
  const parte = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('es-AR', { ...o, timeZone: ZONA })
  const anio = parte({ year: 'numeric' })
  return `${parte({ day: 'numeric' })} de ${parte({ month: 'long' })}${anio === `${new Date().getFullYear()}` ? '' : ` de ${anio}`}`
}

/** Hace cuántos días (del calendario argentino) pasó: "Hoy", "Ayer", "Hace 3 días". */
export function haceDias(instante: string, ahora = new Date()): string {
  const dia = (d: Date) => Date.parse(d.toLocaleDateString('sv-SE', { timeZone: ZONA }))
  const dias = Math.round((dia(ahora) - dia(new Date(instante))) / 86_400_000)
  return dias <= 0 ? 'Hoy' : dias === 1 ? 'Ayer' : `Hace ${dias} días`
}

/** Los meses de una liga: "Ene a mar 2026"; si duró uno solo, "Ene 2026". */
export function entreMeses(desde: string | null, hasta: string | null): string {
  if (!desde || !hasta) return ''
  const [uno, otro] = [diaMes(desde).split(' ')[1], diaMes(hasta).split(' ')[1]]
  return mayuscula(`${uno}${uno === otro ? '' : ` a ${otro}`} ${hasta.slice(0, 4)}`)
}

/** Un instante como valor de un <input type="datetime-local"> en hora argentina: "2026-12-20T19:00". */
export function entradaArgentina(instante: string): string {
  return new Date(instante).toLocaleString('sv-SE', { timeZone: ZONA, hour12: false }).replace(' ', 'T').slice(0, 16)
}

/** Sin acentos ni mayúsculas, para buscar. */
export function normalizar(texto: string) {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** Si alguno de esos textos tiene lo que se busca, sin importar tildes ni mayúsculas. */
export const coincide = (buscado: string, ...textos: (string | null)[]) =>
  textos.some((t) => t && normalizar(t).includes(normalizar(buscado.trim())))
