import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { partidosDe, perfilDe } from '../mocks/jugadores'
import { rivalidadesDe } from '../torneo/rivales'
import { renderizarEn } from '../test/renderizar'
import { entrarComo } from '../test/sesiones'
import { servidor, url } from '../test/servidor'

const perfil = perfilDe(1)!
const verPestana = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))

describe('Perfil del jugador', () => {
  it('la ficha muestra dónde juega, sus clasificaciones y sus ganadas y perdidas', async () => {
    renderizarEn('/jugadores/1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Rodrigo Alarcón' })).toBeInTheDocument()
    const ficha = screen.getByRole('complementary', { name: 'Ficha' })
    const fuerte = [...perfil.porTienda].sort((a, b) => b.puntosBrutos - a.puntosBrutos)[0]
    expect(await within(ficha).findByRole('link', { name: fuerte.tienda })).toHaveAttribute('href', `/tiendas/${fuerte.tiendaId}`)
    expect(within(ficha).getByRole('list', { name: 'Clasificaciones' })).toHaveTextContent('Nacional: Clasificado. Clasificado en Liga de verano')
    const r = perfil.record
    const total = r.victorias + r.derrotas + r.empates
    expect(ficha).toHaveTextContent(`Ganadas${r.victorias}${Math.round((r.victorias * 100) / total)}%`)
    expect(ficha).toHaveTextContent(`Perdidas${r.derrotas}`)
    expect(ficha).toHaveTextContent(`${perfil.historial.length}Torneos jugados`) // todos, no solo los del Entretienda
    expect(within(ficha).queryByRole('link', { name: 'Mi cuenta' })).not.toBeInTheDocument()
  })

  it('cada resultado se abre y muestra sus rondas', async () => {
    renderizarEn('/jugadores/1')
    const lista = await screen.findByRole('list', { name: 'Resultados' })
    const primero = perfil.historial[0]
    const suyos = partidosDe(1).filter((p) => p.eventoId === primero.eventoId)
    const [fila] = within(lista).getAllByRole('button')
    expect(fila).toHaveTextContent(primero.nombre)
    await userEvent.click(fila)
    expect(within(fila.closest('li')!).getByRole('link', { name: 'Ver el evento' })).toHaveAttribute('href', `/eventos/${primero.eventoId}`)
    await waitFor(() => expect(within(fila.closest('li')!).getAllByRole('listitem')).toHaveLength(suyos.length))
    await userEvent.click(screen.getByRole('button', { name: `Ver los ${perfil.historial.length}` }))
    expect(within(lista).getAllByRole('button')).toHaveLength(perfil.historial.length)
  })

  it('con mi cuenta, el perfil de otro muestra cómo nos fue y el mío lleva a mi cuenta', async () => {
    entrarComo('JUGADOR')
    const { router } = renderizarEn('/jugadores/2')
    const entre = partidosDe(1).filter((p) => p.rival?.id === 2)
    const gane = entre.filter((p) => p.resultado === 'VICTORIA').length
    if (entre.length) expect(await screen.findByRole('region', { name: 'Contra vos' })).toHaveTextContent(`Le ganaste ${gane}`)
    await act(() => router.navigate('/jugadores/1'))
    expect(await screen.findByRole('link', { name: 'Mi cuenta' })).toHaveAttribute('href', '/cuenta')
  })

  it('en Rivales va cómo le fue contra cada uno, con link al cara a cara, y Números no existe', async () => {
    renderizarEn('/jugadores/1')
    await verPestana('Rivales')
    const esperados = rivalidadesDe(partidosDe(1))
    const filas = within(await screen.findByRole('list', { name: 'Rivales' })).getAllByRole('listitem')
    expect(filas).toHaveLength(esperados.length)
    const [r] = esperados
    expect(filas[0]).toHaveTextContent(r.rival.nombre)
    if (r.victorias) expect(filas[0]).toHaveTextContent(`${r.victorias} ganada`)
    expect(within(filas[0]).getByRole('link')).toHaveAttribute('href', `/jugadores/1/vs/${r.rival.id}`)
    expect(screen.queryByRole('button', { name: 'Números' })).not.toBeInTheDocument()
    expect(screen.queryByText('Enfrentamientos')).not.toBeInTheDocument()
  })

  it('muestra su foto y dónde juega, y dice lo que eligió no mostrar', async () => {
    servidor.use(http.get(url('/api/jugadores/1'), () => HttpResponse.json({
      ...perfil, historial: [], porTienda: [], verResultados: false, verRivales: false, foto: '/api/jugadores/1/foto?v=2', provincia: 'Córdoba', tiendaId: 2 })))
    renderizarEn('/jugadores/1')
    const ficha = await screen.findByRole('complementary', { name: 'Ficha' })
    await waitFor(() => expect(ficha).toHaveTextContent('Córdoba, juega en Antigua'))
    expect(ficha.querySelector('img')?.src).toContain('/api/jugadores/1/foto?v=2')
    expect(ficha).not.toHaveTextContent('Ganadas')
    expect(screen.getByText('Eligió no mostrar sus resultados')).toBeInTheDocument()
    await verPestana('Rivales')
    expect(screen.getByText('Eligió no mostrar sus rivales')).toBeInTheDocument()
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
