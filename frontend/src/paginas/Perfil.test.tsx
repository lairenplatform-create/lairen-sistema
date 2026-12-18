import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { partidosDe, perfilDe } from '../mocks/jugadores'
import { rivalidadesDe } from '../torneo/rivales'
import { renderizarEn } from '../test/renderizar'
import { servidor, url } from '../test/servidor'

const perfil = perfilDe(1)!

describe('Perfil del jugador', () => {
  it('muestra la cabecera con posición, tienda fuerte y total', async () => {
    renderizarEn('/jugadores/1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Rodrigo Alarcón' })).toBeInTheDocument()
    expect(screen.getByText('#1 en la general')).toBeInTheDocument()
    expect(screen.getByText(/Clasificado al Nacional · Clasificado en Liga de verano/)).toBeInTheDocument()
    const fuerte = [...perfil.porTienda].sort((a, b) => b.puntosBrutos - a.puntosBrutos)[0]
    expect(await screen.findByRole('link', { name: new RegExp(`Su tienda fuerte: ${fuerte.tienda}`) }))
      .toHaveAttribute('href', `/tiendas/${fuerte.tiendaId}`)
    expect(screen.getByText('Total en la general').parentElement).toHaveTextContent(`${perfil.totalGeneral} pts`)
  })

  it('muestra OMW, asistencia y % de victorias con el récord', async () => {
    renderizarEn('/jugadores/1')
    await screen.findByRole('heading', { level: 1 })
    expect(screen.getByText('68.4%')).toBeInTheDocument()
    const asistencia = Math.round((perfil.eventosJugados * 100) / perfil.eventosDisputados)
    expect(screen.getByText(`${asistencia}% de asistencia`).parentElement)
      .toHaveTextContent(`${perfil.eventosJugados} /${perfil.eventosDisputados}`)
    const r = perfil.record
    expect(screen.getByText(new RegExp(`${r.victorias}V · ${r.derrotas}D · ${r.empates}E`))).toBeInTheDocument()
  })

  it('muestra los puntos por tienda con su posición en cada tabla', async () => {
    renderizarEn('/jugadores/1')
    const seccion = await screen.findByRole('region', { name: 'Puntos por tienda' })
    const items = within(seccion).getAllByRole('listitem')
    expect(items).toHaveLength(3)
    for (const pt of perfil.porTienda) {
      const item = items.find((li) => li.textContent?.includes(pt.tienda))!
      expect(item).toHaveTextContent(`${pt.puntosBrutos} pts`)
    }
  })

  it('el historial marca los eventos descartados y cada fila lleva a su evento', async () => {
    renderizarEn('/jugadores/1')
    const seccion = await screen.findByRole('region', { name: 'Historial de eventos' })
    const links = within(seccion).getAllByRole('link')
    expect(links).toHaveLength(perfil.historial.length)
    expect(links[0]).toHaveAttribute('href', `/eventos/${perfil.historial[0].eventoId}`)
    const descartadas = perfil.historial.filter((h) => h.descartadaGeneral)
    expect(within(seccion).queryAllByText('Descartado')).toHaveLength(descartadas.length)
  })

  it('lista los enfrentamientos, a un partido, con link al cara a cara', async () => {
    renderizarEn('/jugadores/1')
    const seccion = await screen.findByRole('region', { name: 'Enfrentamientos' })
    const tarjetas = await within(seccion).findAllByRole('article')
    const todos = partidosDe(1)
    expect(tarjetas).toHaveLength(Math.min(10, todos.length))
    const primero = todos[0]
    if (primero.rival) {
      expect(within(tarjetas[0]).getByRole('link', { name: primero.rival.nombre })).toHaveAttribute('href', `/jugadores/1/vs/${primero.rival.id}`)
    }
    expect(seccion).not.toHaveTextContent(/\(\d - \d\)/) // sin marcador de games

    await userEvent.click(within(seccion).getByRole('button', { name: `Ver los ${todos.length} partidos` }))
    expect(within(seccion).getAllByRole('article')).toHaveLength(todos.length)
  })

  it('filtra los enfrentamientos por tienda', async () => {
    renderizarEn('/jugadores/1')
    const seccion = await screen.findByRole('region', { name: 'Enfrentamientos' })
    await within(seccion).findAllByRole('article')
    await userEvent.click(within(seccion).getByRole('button', { name: 'Tienda: Todas' }))
    await userEvent.click(within(screen.getByRole('listbox', { name: 'Tienda' })).getByRole('button', { name: /Card Citadel/ }))
    await waitFor(() => {
      const tarjetas = within(seccion).getAllByRole('article')
      expect(tarjetas.length).toBe(Math.min(10, partidosDe(1, { tienda: 3 }).length))
      expect(tarjetas.every((t) => t.textContent?.includes('Card Citadel'))).toBe(true)
    })
  })

  it('filtra los enfrentamientos por resultado', async () => {
    renderizarEn('/jugadores/1')
    const seccion = await screen.findByRole('region', { name: 'Enfrentamientos' })
    await within(seccion).findAllByRole('article')
    await userEvent.click(within(seccion).getByRole('button', { name: 'Resultado: Todos' }))
    await userEvent.click(within(screen.getByRole('listbox', { name: 'Resultado' })).getByRole('button', { name: /Derrota/ }))
    const derrotas = partidosDe(1).filter((p) => p.resultado === 'DERROTA')
    const tarjetas = within(seccion).getAllByRole('article')
    expect(tarjetas).toHaveLength(Math.min(10, derrotas.length))
    expect(tarjetas.every((t) => t.textContent?.includes('Derrota'))).toBe(true)
  })

  it('muestra a su hijo, su papá y la fija, con link al cara a cara', async () => {
    renderizarEn('/jugadores/1')
    const rivales = await screen.findByRole('region', { name: 'Rivales' })
    const r = rivalidadesDe(partidosDe(1))
    const casos = [['Su hijo', r.hijo], ['Su papá', r.bestiaNegra], ['La fija', r.masFrecuente]] as const
    for (const [titulo, rivalidad] of casos) {
      const tarjeta = within(rivales).getByRole('article', { name: titulo })
      if (rivalidad) {
        expect(within(tarjeta).getByRole('link')).toHaveAttribute('href', `/jugadores/1/vs/${rivalidad.rival.id}`)
        expect(tarjeta).toHaveTextContent(rivalidad.rival.nombre)
        expect(tarjeta).toHaveTextContent(`${rivalidad.victorias}-${rivalidad.derrotas}-${rivalidad.empates} entre ellos`)
      } else {
        expect(tarjeta).toHaveTextContent('Todavía nadie')
      }
    }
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
