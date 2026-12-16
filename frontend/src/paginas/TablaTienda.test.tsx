import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderizarEn } from '../test/renderizar'

// En jsdom no hay CSS: la tabla (desktop) y las tarjetas (mobile) se renderizan las dos.

describe('Tabla de tienda', () => {
  it('muestra el logo, la pestaña activa y la tabla de la tienda', async () => {
    renderizarEn('/tiendas/2')
    expect(await screen.findByRole('heading', { level: 1, name: 'Tabla de Antigua' })).toBeInTheDocument()
    expect(document.querySelector('img[src="/tiendas/antigua.png"]')).not.toBeNull()
    const filas = within(await screen.findByRole('table')).getAllByRole('row').slice(1)
    expect(screen.getByText('Provisoria: hay un evento en curso')).toBeInTheDocument()
    expect(filas).toHaveLength(7)
    expect(filas[0]).toHaveTextContent('I') // posiciones en romanos
    expect(filas[0]).toHaveTextContent('Rodrigo Alarcón')
    expect(filas[0]).toHaveTextContent('12')
    expect(filas[0]).toHaveTextContent('1 / 1') // eventos jugados / terminados de la tienda
  })

  it('cada tienda usa su propio logo y su color', async () => {
    renderizarEn('/tiendas/3')
    expect(await screen.findByRole('heading', { level: 1, name: 'Tabla de Card Citadel' })).toBeInTheDocument()
    expect(document.querySelector('img[src="/tiendas/citadel.png"]')).not.toBeNull()
    expect(screen.getByText('Sede oficial').className).toContain('text-citadel-claro')
  })

  it('muestra el próximo evento en hora argentina', async () => {
    renderizarEn('/tiendas/3')
    // 2026-12-04 22:00 UTC (también dice "Viernes" la info de la tienda: se busca junto a la hora)
    const hora = await screen.findByText(/19:00 hs/)
    expect(hora.parentElement).toHaveTextContent('Viernes')
  })

  it('con un evento en curso muestra "En vivo" en lugar del próximo', async () => {
    renderizarEn('/tiendas/2')
    const proxima = (await screen.findByText('Próximo')).closest('div')!
    expect(await within(proxima).findByText('En vivo')).toBeInTheDocument()
  })

  it('el filtro busca por nombre sin importar acentos ni mayúsculas', async () => {
    renderizarEn('/tiendas/1')
    await screen.findByRole('table')
    await userEvent.type(screen.getByPlaceholderText('Filtrar por jugador…'), 'SOFIA')
    const filas = within(screen.getByRole('table')).getAllByRole('row').slice(1)
    expect(filas).toHaveLength(1)
    expect(filas[0]).toHaveTextContent('Sofía Bravo')
    expect(filas[0]).toHaveTextContent('III') // conserva su posición

    await userEvent.clear(screen.getByPlaceholderText('Filtrar por jugador…'))
    await userEvent.type(screen.getByPlaceholderText('Filtrar por jugador…'), 'zzz')
    expect(screen.getByText('Nadie coincide con ese nombre')).toBeInTheDocument()
  })

  it('no tiene pestañas: se cambia de tienda desde el menú "Tiendas"', async () => {
    const { router } = renderizarEn('/tiendas/2')
    await screen.findByRole('heading', { level: 1, name: 'Tabla de Antigua' })
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: /tiendas/i })[0])
    const menu = screen.getByRole('navigation', { name: 'Tablas por tienda' })
    await userEvent.click(within(menu).getByRole('link', { name: /Magic Dealers/ }))
    expect(router.state.location.pathname).toBe('/tiendas/1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Tabla de Magic Dealers' })).toBeInTheDocument()
  })

  it('el calendario lista los eventos de la tienda', async () => {
    renderizarEn('/tiendas/2')
    const calendario = (await screen.findByRole('heading', { name: 'Eventos en Antigua' })).parentElement!.parentElement!
    const items = within(calendario).getAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(items[0]).toHaveTextContent('Semana 4')
    expect(items[0]).toHaveTextContent('En vivo')
    expect(within(items[0]).getByRole('link')).toHaveAttribute('href', '/en-vivo')
    expect(within(items[1]).getByRole('link')).toHaveAttribute('href', '/eventos/7')
    expect(items[2]).toHaveTextContent('No se jugó')
    expect(within(items[2]).queryByRole('link')).not.toBeInTheDocument()
  })

  it('muestra el día y la dirección, y "Ver en Maps" deja elegir Google Maps o Waze', async () => {
    renderizarEn('/tiendas/3')
    const info = await screen.findByRole('region', { name: 'Información' })
    expect(info).toHaveTextContent('Viernes')
    expect(info).toHaveTextContent('Solís 523, C1008 Cdad. Autónoma de Buenos Aires')

    const boton = within(info).getByRole('button', { name: /Ver en Maps/ })
    expect(boton).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(boton)
    const opciones = within(info).getByRole('list', { name: 'Abrir con' })
    const direccion = encodeURIComponent('Solís 523, C1008 Cdad. Autónoma de Buenos Aires')
    expect(within(opciones).getByRole('link', { name: /Google Maps/ }))
      .toHaveAttribute('href', `https://www.google.com/maps/search/?api=1&query=${direccion}`)
    const waze = within(opciones).getByRole('link', { name: /Waze/ })
    expect(waze).toHaveAttribute('href', `https://waze.com/ul?q=${direccion}&navigate=yes`)
    expect(waze).toHaveAttribute('target', '_blank')
  })

  it('una tienda que no existe muestra el 404', async () => {
    renderizarEn('/tiendas/99')
    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })

  it('el menú "Tiendas" muestra el logo de cada tienda', async () => {
    renderizarEn('/tiendas/1')
    await userEvent.click(screen.getAllByRole('button', { name: /tiendas/i })[0])
    const menu = screen.getByRole('navigation', { name: 'Tablas por tienda' })
    const logos = [...menu.querySelectorAll('img')].map((i) => i.getAttribute('src'))
    expect(logos).toEqual(['/tiendas/dealers.png', '/tiendas/antigua.png', '/tiendas/citadel.png'])
    expect(within(menu).getByRole('link', { name: /Magic Dealers/ })).toHaveAttribute('aria-current', 'page')
  })
})
