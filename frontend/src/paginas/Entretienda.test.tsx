import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { renderizarEn } from '../test/renderizar'
import { servidor, TABLA_GENERAL, url } from '../test/servidor'

describe('Entretienda', () => {
  it('es como una liga: la tabla general, con los puntos de cada semana, y la de cada tienda', async () => {
    renderizarEn('/entretienda')
    const tabla = await screen.findByRole('list', { name: 'Tabla de la liga' })
    const primero = within(tabla).getByRole('button', { name: '1.º Rodrigo Alarcón, 9 fechas, 36 puntos' })
    await userEvent.click(primero)
    expect(await within(tabla).findByText('Sem. 1, Antigua')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Antigua' }))
    expect(await screen.findByRole('button', { name: '1.º Lucas Ferreyra, 1 fecha, 14 puntos' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Fechas' }))
    expect(screen.getByRole('list', { name: 'Fechas' })).toHaveTextContent('Semana 1Antigua')
  })

  it('en Cómo suma dice que la peor de cada semana no cuenta', async () => {
    renderizarEn('/entretienda/1')
    await userEvent.click(await screen.findByRole('button', { name: 'Cómo suma' }))
    expect(screen.getByRole('list', { name: 'Reglas' })).toHaveTextContent('De las fechas de cada semana, tu peor no cuenta.')
  })

  it('sin resultados muestra un aviso', async () => {
    servidor.use(http.get(url('/api/tablas/general'), () => HttpResponse.json({ ...TABLA_GENERAL, filas: [] })))
    renderizarEn('/entretienda')
    expect(await screen.findByText('Todavía no hay resultados')).toBeInTheDocument()
  })

  it('si falla la tabla muestra el error y se puede reintentar', async () => {
    let pedidos = 0
    servidor.use(http.get(url('/api/tablas/general'), () => {
      pedidos++
      return HttpResponse.json({ title: 'Error interno', status: 500, detail: 'Ocurrió un error inesperado.' }, { status: 500 })
    }))
    renderizarEn('/entretienda')
    expect(await screen.findByRole('alert')).toHaveTextContent('Error interno')
    await userEvent.click(screen.getByRole('button', { name: /reintentar/i }))
    expect(pedidos).toBeGreaterThan(1)
  })
})
