import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { renderizarEn } from '../test/renderizar'
import { DETALLE_EN_CURSO } from '../mocks/datos'
import { EVENTOS, servidor, TABLA_GENERAL, url } from '../test/servidor'

// En jsdom no hay CSS: las versiones desktop y mobile se renderizan las dos. Por eso se busca dentro de
// la tabla (desktop) o con getAll.

describe('Inicio', () => {
  it('muestra el podio y el top 10 de la tabla general', async () => {
    renderizarEn('/')
    const tabla = await screen.findByRole('table')
    const filas = within(tabla).getAllByRole('row').slice(1)
    expect(filas).toHaveLength(10)
    expect(filas[0]).toHaveTextContent('Rodrigo Alarcón')
    expect(filas[0]).toHaveTextContent('36')
    expect(filas[0]).toHaveTextContent('68.4%')
    expect(screen.getByText('Líder provisorio')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Rodrigo Alarcón/ })[0]).toHaveAttribute('href', '/jugadores/1')
  })

  it('el podio marca oro, plata y bronce', async () => {
    renderizarEn('/')
    const podio = await screen.findByRole('region', { name: 'Podio' })
    // en jsdom se renderizan la versión desktop y la mobile; se mira la de desktop (las primeras 3)
    const [oro, plata, bronce] = await within(podio).findAllByRole('link')
    expect(oro).toHaveAccessibleName('1° Rodrigo Alarcón, 36 puntos')
    expect(oro).toHaveTextContent('Oro')
    expect(oro).toHaveAttribute('href', '/jugadores/1')
    expect(plata).toHaveAccessibleName('2° Ignacio Valdés, 33 puntos')
    expect(plata).toHaveTextContent('Plata')
    expect(bronce).toHaveAccessibleName('3° Sofía Bravo, 31 puntos')
    expect(bronce).toHaveTextContent('Bronce')
  })

  it('los empatados comparten posición', async () => {
    renderizarEn('/')
    const filas = within(await screen.findByRole('table')).getAllByRole('row').slice(1)
    expect(within(filas[8]).getAllByRole('cell')[0]).toHaveTextContent('9')
    expect(within(filas[9]).getAllByRole('cell')[0]).toHaveTextContent('9')
  })

  it('"Ver tabla completa" muestra a todos y se puede volver al top 10', async () => {
    renderizarEn('/')
    await userEvent.click(await screen.findByRole('button', { name: 'Ver tabla completa (16 jugadores)' }))
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(17)
    await userEvent.click(screen.getByRole('button', { name: 'Ver solo el top 10' }))
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(11)
  })

  it('la cabecera muestra semana, jugadores, eventos y tienda líder', async () => {
    renderizarEn('/')
    expect(await screen.findByText('Semana 04 / Temporada I')).toBeInTheDocument()
    expect(screen.getByText(/puntos provisorios/)).toBeInTheDocument()
    // Magic Dealers lidera el balance (aparece en la métrica y en el balance)
    expect((await screen.findAllByText('86 pts')).length).toBeGreaterThan(0)
    expect(screen.getByText('Tienda líder').parentElement).toHaveTextContent('Magic Dealers')
  })

  it('el banner en vivo muestra la tienda, la ronda y las mesas en juego', async () => {
    renderizarEn('/')
    const banner = await screen.findByRole('region', { name: 'Evento en vivo' })
    expect(await within(banner).findByText(/Ronda 3/)).toBeInTheDocument()
    expect(banner).toHaveTextContent('Antigua')
    const enJuego = DETALLE_EN_CURSO.rondas.at(-1)!.partidos.filter((p) => p.resultado === 'EN_JUEGO').length
    expect(banner).toHaveTextContent(`${enJuego} mesas en juego`)
    expect(within(banner).getByRole('link')).toHaveAttribute('href', '/en-vivo')
  })

  /** Los eventos de ejemplo sin las que tengan alguno de estos estados. */
  const eventosSin = (...estados: string[]) => {
    const quedan = EVENTOS.filter((f) => !estados.includes(f.estado))
    servidor.use(http.get(url('/api/eventos'), ({ request }) => {
      const estado = new URL(request.url).searchParams.get('estado')
      return HttpResponse.json(estado ? quedan.filter((f) => f.estado === estado) : quedan)
    }))
  }

  it('sin evento en curso anuncia la próxima, con su tienda, día y horario', async () => {
    eventosSin('EN_CURSO')
    renderizarEn('/')
    const banner = await screen.findByRole('region', { name: 'Nuevo evento' })
    expect(screen.queryByRole('region', { name: 'Evento en vivo' })).not.toBeInTheDocument()
    const proxima = EVENTOS.find((f) => f.estado === 'PROXIMA')!
    expect(banner).toHaveTextContent(proxima.tienda)
    expect(banner).toHaveTextContent(/Viernes 0?4\/12 · 19:00 hs/)
    expect(within(banner).getByRole('link', { name: /Ver evento/ })).toHaveAttribute('href', `/eventos/${proxima.id}`)
  })

  it('sin evento en curso ni próxima avisa que no hay eventos publicados', async () => {
    eventosSin('EN_CURSO', 'PROXIMA')
    renderizarEn('/')
    const banner = await screen.findByRole('region', { name: 'Sin eventos publicados' })
    expect(banner).toHaveTextContent('Todavía no hay eventos publicados')
    expect(within(banner).queryByRole('link')).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Evento en vivo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Nuevo evento' })).not.toBeInTheDocument()
  })

  it('con un evento en vivo no anuncia la próxima', async () => {
    renderizarEn('/')
    await screen.findByRole('region', { name: 'Evento en vivo' })
    expect(screen.queryByRole('region', { name: 'Nuevo evento' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Sin eventos publicados' })).not.toBeInTheDocument()
  })

  it('la pestaña de una tienda cambia la tabla y queda en la URL', async () => {
    const { router } = renderizarEn('/')
    await userEvent.click(await screen.findByRole('tab', { name: 'Antigua' }))
    expect(router.state.location.search).toBe('?tabla=2')
    expect(screen.getByRole('tab', { name: 'Antigua' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Tabla de Antigua')
    expect(screen.getAllByText('Se suman todos los eventos terminados de la tienda.').length).toBeGreaterThan(0)
    const filas = within(await screen.findByRole('table')).getAllByRole('row').slice(1)
    expect(filas).toHaveLength(7)
    await userEvent.click(screen.getByRole('tab', { name: 'General' }))
    expect(router.state.location.search).toBe('')
  })

  it('entrando con ?tabla=3 abre la de Card Citadel', async () => {
    renderizarEn('/?tabla=3')
    expect(await screen.findByRole('heading', { level: 1, name: 'Tabla de Card Citadel' })).toBeInTheDocument()
  })

  it('el balance territorial suma los puntos de la tabla de cada tienda', async () => {
    renderizarEn('/')
    const titulo = await screen.findByRole('heading', { name: 'Balance territorial por tienda' })
    const balance = titulo.parentElement!
    expect(balance).toHaveTextContent('200 pts en total')
    const dealers = within(balance).getByRole('link', { name: /Magic Dealers/ })
    expect(dealers).toHaveTextContent('86 pts')
    expect(dealers).toHaveTextContent('(43.0%)')
    expect(dealers).toHaveTextContent('Líder')
    expect(dealers).toHaveAttribute('href', '/?tabla=1')
  })

  it('las reglas van debajo del balance, con la general, la de cada tienda y los desempates', async () => {
    renderizarEn('/')
    const balance = await screen.findByRole('heading', { name: 'Balance territorial por tienda' })
    const reglas = screen.getByRole('heading', { level: 2, name: 'Reglas' })
    expect(balance.compareDocumentPosition(reglas) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    for (const titulo of ['Tabla general', 'Tabla de cada tienda', 'Desempates']) {
      expect(screen.getByRole('heading', { level: 3, name: titulo })).toBeInTheDocument()
    }
    expect(screen.getByText('Las tres tiendas suman igual.')).toBeInTheDocument()
  })

  it('sin resultados muestra un aviso', async () => {
    servidor.use(http.get(url('/api/tablas/general'), () => HttpResponse.json({ ...TABLA_GENERAL, filas: [] })))
    renderizarEn('/')
    expect(await screen.findByText('Todavía no hay resultados')).toBeInTheDocument()
  })

  it('si falla la tabla muestra el error y se puede reintentar', async () => {
    let pedidos = 0
    servidor.use(http.get(url('/api/tablas/general'), () => {
      pedidos++
      return HttpResponse.json({ title: 'Error interno', status: 500, detail: 'Ocurrió un error inesperado.' }, { status: 500 })
    }))
    renderizarEn('/')
    expect(await screen.findByRole('alert')).toHaveTextContent('Error interno')
    await userEvent.click(screen.getByRole('button', { name: /reintentar/i }))
    expect(pedidos).toBeGreaterThan(1)
  })
})
