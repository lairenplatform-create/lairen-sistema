import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { caraACara } from '../mocks/jugadores'
import { renderizarEn } from '../test/renderizar'

describe('Cara a cara', () => {
  const datos = caraACara(1, 2)

  it('muestra a los dos jugadores con su posición y su total', async () => {
    renderizarEn('/jugadores/1/vs/2')
    const rodrigo = await screen.findByRole('link', { name: /Puesto 1\s*Rodrigo Alarcón/ })
    expect(rodrigo).toHaveAttribute('href', '/jugadores/1')
    expect(rodrigo).toHaveTextContent(`${datos.jugador.totalGeneral} pts en la general`)
    expect(screen.getByRole('link', { name: /Puesto 2\s*Ignacio Valdés/ })).toHaveAttribute('href', '/jugadores/2')
  })

  it('el marcador suma victorias de cada lado y empates', async () => {
    renderizarEn('/jugadores/1/vs/2')
    const marcador = await screen.findByLabelText('Marcador')
    expect(marcador).toHaveTextContent(`Victorias de Rodrigo${datos.jugador.victorias}`)
    expect(marcador).toHaveTextContent(`Empates${datos.empates}`)
    expect(marcador).toHaveTextContent(`Victorias de Ignacio${datos.rival.victorias}`)
    const n = datos.partidos.length
    expect(marcador).toHaveTextContent(`${n} ${n === 1 ? 'partido' : 'partidos'} entre ellos`)
  })

  it('el historial dice quién ganó cada partido, a un juego (sin marcador de games)', async () => {
    renderizarEn('/jugadores/1/vs/2')
    const historial = await screen.findByRole('region', { name: 'Historial de enfrentamientos' })
    const filas = within(historial).getAllByRole('link')
    expect(filas).toHaveLength(datos.partidos.length)
    datos.partidos.forEach((p, i) => {
      expect(filas[i]).toHaveAttribute('href', `/eventos/${p.eventoId}`)
      if (p.resultado === 'VICTORIA') expect(filas[i]).toHaveTextContent('Ganó Rodrigo Alarcón')
      if (p.resultado === 'DERROTA') expect(filas[i]).toHaveTextContent('Ganó Ignacio Valdés')
      if (p.resultado === 'EMPATE') expect(filas[i]).toHaveTextContent('Empate')
    })
    expect(historial).not.toHaveTextContent(/\d\s*—\s*\d/)
  })

  it('compara % de victorias, puntos y promedio de oponente', async () => {
    renderizarEn('/jugadores/1/vs/2')
    const comparacion = await screen.findByRole('region', { name: 'Comparación' })
    for (const titulo of ['% de victorias', 'Puntos en la general', 'Promedio de oponente']) {
      expect(within(comparacion).getByRole('article', { name: titulo })).toBeInTheDocument()
    }
    expect(await within(comparacion).findByText('68.4%')).toBeInTheDocument()
  })

  it('no tiene el botón "Dar vuelta"', async () => {
    renderizarEn('/jugadores/1/vs/2')
    await screen.findByLabelText('Marcador')
    expect(screen.queryByRole('link', { name: /Dar vuelta/ })).not.toBeInTheDocument()
  })

  it('si nunca se enfrentaron lo avisa', async () => {
    const sinPartidos = [...Array(16).keys()].map((i) => i + 1).find((r) => r !== 16 && caraACara(16, r).partidos.length === 0)!
    renderizarEn(`/jugadores/16/vs/${sinPartidos}`)
    expect(await screen.findByText('Nunca se enfrentaron')).toBeInTheDocument()
  })

  it('el mismo jugador contra sí mismo lo explica', () => {
    renderizarEn('/jugadores/3/vs/3')
    expect(screen.getByText('Es el mismo jugador')).toBeInTheDocument()
  })

  it('un jugador que no existe muestra el 404', async () => {
    renderizarEn('/jugadores/1/vs/999')
    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })
})
