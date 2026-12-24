import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderizarEn } from '../test/renderizar'

describe('Buscador', () => {
  it('sin texto no muestra nada; un jugador dice dónde juega', async () => {
    renderizarEn('/buscar')
    expect(await screen.findByText('Escribí un nombre o un lugar.')).toBeInTheDocument()
    await userEvent.type(screen.getByPlaceholderText('Jugador, tienda o evento…'), 'rodrigo')
    const jugador = await screen.findByRole('link', { name: /Rodrigo Alarcón/ })
    expect(jugador).toHaveTextContent('CABA, juega en Antigua')
    expect(jugador).toHaveAttribute('href', '/jugadores/1')
  })

  it('busca mientras se escribe, sin importar acentos, y guarda el texto en la URL', async () => {
    const { router } = renderizarEn('/buscar')
    await userEvent.type(await screen.findByPlaceholderText('Jugador, tienda o evento…'), 'SOFIA')
    const resultados = screen.getByRole('region', { name: 'Resultados' })
    await waitFor(() => expect(within(resultados).getAllByRole('link')).toHaveLength(1))
    expect(within(resultados).getByRole('link')).toHaveTextContent('Sofía Bravo')
    expect(screen.getByRole('status')).toHaveTextContent('1 jugador para “SOFIA”')
    expect(router.state.location.search).toBe('?q=SOFIA')
  })

  it('entrando con ?q= ya busca, y Escape borra', async () => {
    renderizarEn('/buscar?q=so')
    const entrada = await screen.findByPlaceholderText('Jugador, tienda o evento…')
    expect(entrada).toHaveValue('so')
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('4 jugadores para “so”'))
    await userEvent.type(entrada, '{Escape}')
    expect(entrada).toHaveValue('')
  })

  it('B28: encuentra tiendas y eventos, con las palabras en cualquier orden', async () => {
    renderizarEn('/buscar?q=antigua')
    const tiendas = await screen.findByRole('list', { name: 'Tiendas' })
    expect(within(tiendas).getByRole('link')).toHaveAttribute('href', '/tiendas/2')
    expect(within(screen.getByRole('list', { name: 'Eventos' })).getAllByRole('link')[0]).toHaveTextContent('Antigua semana')
    expect(screen.queryByRole('list', { name: 'Jugadores' })).not.toBeInTheDocument()

    const entrada = screen.getByPlaceholderText('Jugador, tienda o evento…')
    await userEvent.clear(entrada)
    await userEvent.type(entrada, 'SEMANA')
    const boton = await screen.findByRole('button', { name: /^Ver los \d+ eventos$/ })
    expect(within(screen.getByRole('list', { name: 'Eventos' })).getAllByRole('link')).toHaveLength(9)
    await userEvent.click(boton)
    expect(within(screen.getByRole('list', { name: 'Eventos' })).getAllByRole('link').length).toBeGreaterThan(9)

    await userEvent.clear(entrada)
    await userEvent.type(entrada, '2 antigua torneo')
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('1 evento para “2 antigua torneo”'))
  })

  it('avisa cuando nadie coincide', async () => {
    renderizarEn('/buscar?q=zzzz')
    expect(await screen.findByText('Nada coincide con “zzzz”')).toBeInTheDocument()
  })

  it('en el buscador no aparece el campo de búsqueda del header', async () => {
    renderizarEn('/buscar')
    expect(screen.queryByPlaceholderText('Buscar jugador, tienda o evento')).not.toBeInTheDocument()
  })
})
