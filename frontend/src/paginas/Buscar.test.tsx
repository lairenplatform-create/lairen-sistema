import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { detalleDeEvento, EVENTOS } from '../mocks/datos'
import { renderizarEn } from '../test/renderizar'

describe('Buscador de jugadores', () => {
  it('sin texto muestra el top de la general', async () => {
    renderizarEn('/buscar')
    const resultados = screen.getByRole('region', { name: 'Resultados' })
    expect(within(resultados).getByText('Top de la general')).toBeInTheDocument()
    const links = await within(resultados).findAllByRole('link')
    expect(links[0]).toHaveTextContent('Rodrigo Alarcón')
    expect(links[0]).toHaveTextContent('Líder de la general')
    expect(links[0]).toHaveAttribute('href', '/jugadores/1')
  })

  it('busca mientras se escribe, sin importar acentos, y guarda el texto en la URL', async () => {
    const { router } = renderizarEn('/buscar')
    await userEvent.type(screen.getByPlaceholderText('Nombre del jugador…'), 'SOFIA')
    const resultados = screen.getByRole('region', { name: 'Resultados' })
    await waitFor(() => expect(within(resultados).getAllByRole('link')).toHaveLength(1))
    expect(within(resultados).getByRole('link')).toHaveTextContent('Sofía Bravo')
    expect(screen.getByRole('status')).toHaveTextContent('1 jugador para “SOFIA”')
    expect(router.state.location.search).toBe('?q=SOFIA')
  })

  it('entrando con ?q= ya busca, y Escape borra', async () => {
    renderizarEn('/buscar?q=so')
    const entrada = screen.getByPlaceholderText('Nombre del jugador…')
    expect(entrada).toHaveValue('so')
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('4 jugadores para “so”'))
    await userEvent.type(entrada, '{Escape}')
    expect(entrada).toHaveValue('')
  })

  it('avisa cuando nadie coincide', async () => {
    renderizarEn('/buscar?q=zzzz')
    expect(await screen.findByText('Nadie coincide con “zzzz”')).toBeInTheDocument()
  })

  it('muestra los ganadores de cada tienda en la última semana', async () => {
    renderizarEn('/buscar')
    const cuadro = await screen.findByRole('region', { name: 'Ganadores de la semana 4' })
    const dealers = detalleDeEvento(9)!.standing[0].jugador.nombre
    const antigua = detalleDeEvento(EVENTOS.find((f) => f.estado === 'EN_CURSO')!.id)!.standing[0].jugador.nombre
    const [tarjetaDealers, tarjetaAntigua, tarjetaCitadel] = within(cuadro).getAllByRole('listitem')
    await waitFor(() => expect(tarjetaDealers).toHaveTextContent(dealers))
    expect(tarjetaDealers).toHaveTextContent('Ganó el evento')
    await waitFor(() => expect(tarjetaAntigua).toHaveTextContent(antigua))
    expect(tarjetaAntigua).toHaveTextContent('Va primero')
    expect(tarjetaCitadel).toHaveTextContent('Todavía no jugó esta semana.') // su evento es la próxima
  })

  it('en el buscador no aparece el campo de búsqueda del header', async () => {
    renderizarEn('/buscar')
    expect(screen.queryByPlaceholderText('Buscar jugador...')).not.toBeInTheDocument()
  })
})
