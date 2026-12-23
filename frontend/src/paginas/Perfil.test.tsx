import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { partidosDe, perfilDe } from '../mocks/jugadores'
import { rivalidadesDe } from '../torneo/rivales'
import { renderizarEn } from '../test/renderizar'
import { entrarComo } from '../test/sesiones'
import { servidor, url } from '../test/servidor'

const perfil = perfilDe(1)!

describe('Usuario: mi perfil', () => {
  beforeEach(() => entrarComo('JUGADOR'))

  it('la ficha muestra mis clasificaciones, mis ganadas y perdidas y lo que gané', async () => {
    renderizarEn('/cuenta')
    const ficha = await screen.findByRole('complementary', { name: 'Mi perfil' })
    expect(within(ficha).getByRole('list', { name: 'Clasificaciones' })).toHaveTextContent('Nacional 2027: Clasificado. Clasificado en Liga de verano')
    const r = perfil.record
    const total = r.victorias + r.derrotas + r.empates
    expect(ficha).toHaveTextContent(`Ganadas${r.victorias}${Math.round((r.victorias * 100) / total)}%`)
    expect(ficha).toHaveTextContent(`Perdidas${r.derrotas}`)
    expect(ficha).toHaveTextContent(`${perfil.historial.length}Torneos jugados`) // todos, no solo los del Entretienda
    expect(within(ficha).getByRole('region', { name: 'Torneos ganados' })).toBeInTheDocument()
  })

  it('el primer resultado viene abierto con sus rondas, y se ven todos', async () => {
    renderizarEn('/cuenta')
    const lista = await screen.findByRole('list', { name: 'Resultados' })
    const primero = perfil.historial[0]
    const suyos = partidosDe(1).filter((p) => p.eventoId === primero.eventoId)
    const [fila] = within(lista).getAllByRole('button')
    expect(fila).toHaveTextContent(primero.nombre)
    expect(lista).toHaveTextContent(`${perfil.historial[1].posicion}.ºde ${perfil.historial[1].jugaron}`)
    expect(within(fila.closest('li')!).getByRole('link', { name: 'Ver el evento' })).toHaveAttribute('href', `/eventos/${primero.eventoId}`)
    await waitFor(() => expect(within(fila.closest('li')!).getAllByRole('listitem')).toHaveLength(suyos.length))
    await userEvent.click(screen.getByRole('button', { name: `Ver los ${perfil.historial.length}` }))
    expect(within(lista).getAllByRole('button')).toHaveLength(perfil.historial.length)
  })

  it('en Rivales va cómo me fue contra cada uno, con link a su perfil', async () => {
    renderizarEn('/cuenta')
    await userEvent.click(await screen.findByRole('button', { name: 'Rivales' }))
    const esperados = rivalidadesDe(partidosDe(1))
    const filas = within(await screen.findByRole('list', { name: 'Rivales' })).getAllByRole('listitem')
    expect(filas).toHaveLength(esperados.length)
    const [r] = esperados
    expect(filas[0]).toHaveTextContent(r.rival.nombre)
    if (r.victorias) expect(filas[0]).toHaveTextContent(`${r.victorias} ganada`)
    expect(within(filas[0]).getByRole('link')).toHaveAttribute('href', `/jugadores/${r.rival.id}`)
  })

  it('la vitrina muestra el título más grande y el resto en los estantes', async () => {
    const ganado = { ...perfil.historial[0], estado: 'TERMINADA' as const, posicion: 1 }
    servidor.use(http.get(url('/api/jugadores/1'), () => HttpResponse.json({ ...perfil, historial: [
      { ...ganado, eventoId: 901, nombre: 'Martes', tipo: 'LIGA', deLiga: true }, { ...ganado, eventoId: 902, nombre: 'Nacional 2026', tipo: 'NACIONAL', deLiga: false }] })))
    renderizarEn('/cuenta/vitrina')
    expect(await screen.findByRole('region', { name: 'Tu título más grande' })).toHaveTextContent('Nacional 2026')
    expect(screen.getByText('Ganaste 1 torneo y 1 fecha de liga.')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Ligas' })).toHaveTextContent('Martes')
  })
})

describe('Perfil de otro jugador', () => {
  it('muestra de dónde es, sus pases, sus ligas y lo que ganó', async () => {
    servidor.use(http.get(url('/api/jugadores/1'), () => HttpResponse.json({ ...perfil, foto: '/api/jugadores/1/foto?v=2', provincia: 'Córdoba', tiendaId: 2 })))
    renderizarEn('/jugadores/1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Rodrigo Alarcón' })).toBeInTheDocument()
    expect(await screen.findByText('Córdoba, juega en Antigua')).toBeInTheDocument()
    expect(document.querySelector('main img')).toHaveAttribute('src', expect.stringContaining('/api/jugadores/1/foto?v=2'))
    expect(screen.getByRole('list', { name: 'Clasificaciones' })).toHaveTextContent('Clasificado en Liga de verano')
    const ligas = screen.getByRole('region', { name: 'Sus ligas' })
    expect(ligas).toHaveTextContent('Torneo EntretiendaMagic Dealers, Antigua y Card Citadel, 64 puntos3.º')
    expect(screen.getByRole('region', { name: 'Lo que ganó' })).toHaveTextContent('Liga de veranoAntigua, Ene a mar 2026')
    expect(screen.queryByRole('button', { name: 'Resultados' })).not.toBeInTheDocument() // los resultados los ve cada uno en Usuario
  })

  it('con mi cuenta, el perfil de otro muestra cómo nos fue y el mío no', async () => {
    entrarComo('JUGADOR')
    const { router } = renderizarEn('/jugadores/2')
    const entre = partidosDe(1).filter((p) => p.rival?.id === 2)
    const gane = entre.filter((p) => p.resultado === 'VICTORIA').length
    if (entre.length) expect(await screen.findByRole('region', { name: 'Contra vos' })).toHaveTextContent(`Le ganaste ${gane}`)
    await act(() => router.navigate('/jugadores/1'))
    expect(await screen.findByRole('heading', { level: 1, name: perfil.nombre })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Contra vos' })).not.toBeInTheDocument()
  })

  it('ya no tiene el botón "Comparar con otro jugador"', async () => {
    renderizarEn('/jugadores/1')
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('button', { name: /Comparar/ })).not.toBeInTheDocument()
  })

  it('una cuenta unida a otra redirige al perfil del principal', async () => {
    servidor.use(http.get(url('/api/jugadores/40'), () => HttpResponse.json(perfil)))
    const { router } = renderizarEn('/jugadores/40')
    await waitFor(() => expect(router.state.location.pathname).toBe('/jugadores/1'))
  })

  it('un jugador que no existe muestra el 404', async () => {
    renderizarEn('/jugadores/999')
    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })
})
