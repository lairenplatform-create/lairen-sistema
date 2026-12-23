import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { api } from '../../api/endpoints'
import { NOMBRES } from '../../mocks/datos'
import { renderizarEn } from '../../test/renderizar'
import { entrarComo } from '../../test/sesiones'

// Todas las pantallas de admin necesitan sesión
beforeEach(() => {
  entrarComo('ADMIN', { token: 'token-de-ejemplo', expiraEn: new Date(Date.now() + 3_600_000).toISOString() })
})

describe('Admin · Eventos', () => {
  it('crea un evento oficial con jueces y pases de más', async () => {
    renderizarEn('/admin/eventos/nuevo')
    await userEvent.click(await screen.findByRole('button', { name: 'Publicar y asignar' }))
    expect(await screen.findByText('Elegí qué tienda lo organiza.')).toBeInTheDocument()

    await userEvent.selectOptions(screen.getByLabelText('Tienda que lo organiza'), 'Antigua')
    expect(screen.getByLabelText('Formato')).toHaveValue('REGIONAL')
    await userEvent.type(screen.getByLabelText('Nombre (opcional)'), 'Regional Sur')
    await userEvent.type(screen.getByLabelText('Fecha'), '20/11/2027')
    const buscar = screen.getByRole('searchbox', { name: 'Buscar un juez o pegar emails' })
    await userEvent.type(buscar, 'nadie@mail.com')
    expect(screen.getByText(/nadie@mail.com: todavía no es juez de ninguna tienda/)).toBeInTheDocument()
    await userEvent.clear(buscar)
    await userEvent.click(buscar)
    await userEvent.paste('martin@mail.com, sofia@mail.com')
    await userEvent.click(screen.getByRole('button', { name: 'Marcar a los 2' }))
    expect(screen.getByText('2 jueces elegidos')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Un pase más' }))
    expect(screen.getByText(/^En total: lo que diga la tabla, con 1 pase de más al Nacional/)).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(/^Por qué/), 'Más lugares')
    await userEvent.selectOptions(screen.getByLabelText('Da pases a'), 'CONCLAVE')
    expect(screen.getByText('En total: 1 pase al Cónclave de Campeones.')).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('Formato'), 'WINTER_CUP')
    expect(screen.getByText(/^En total: 5 pases al Nacional/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Publicar y asignar' }))
    expect(await screen.findByText('Publicado. Se lo asignamos a Antigua y le avisamos por mail. Invitamos a 2 jueces.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Regional Sur/ })).toHaveTextContent('Antigua, 0 de 64 anotados, 2 jueces, 2 pases al Nacional (1 de más)')
  })

  it('cancela un evento después de avisar a cuántos les llega', async () => {
    renderizarEn('/admin/eventos/11/editar')
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar evento' }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Hay 5 anotados. Les avisamos por mail, y también a Card Citadel.')
    await userEvent.click(screen.getByRole('button', { name: 'Sí, cancelarlo' }))
    expect(await screen.findByText(/quedó cancelado\.$/)).toBeInTheDocument()
  })

  it('filtra la lista por tienda', async () => {
    renderizarEn('/admin/eventos')
    const lista = await screen.findByRole('list', { name: 'Eventos' })
    await userEvent.selectOptions(screen.getByLabelText('Tienda'), await screen.findByRole('option', { name: 'Antigua' }))
    expect(within(lista).getAllByRole('listitem').every((li) => li.textContent?.includes('Antigua'))).toBe(true)
  })
})

describe('Admin · Jugadores', () => {
  it('busca una cuenta, ve lo suyo y le suma y le separa lo que jugó sin cuenta', async () => {
    renderizarEn('/admin/jugadores')
    expect(await screen.findByText('15 jugadores')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('searchbox'), 'rodrigo@')
    expect(screen.getByRole('status')).toHaveTextContent('1 de 15 jugadores')
    const fila = screen.getByRole('link', { name: /Rodrigo Alarcón/ })
    expect(fila).toHaveTextContent('1 sanción')
    await userEvent.click(fila)

    expect(await screen.findByRole('region', { name: 'Sanciones' })).toHaveTextContent('Llegó tarde a la mesa.Semana 1, ronda 1. 4 de agosto')
    expect(screen.getByRole('link', { name: 'Ver perfil' })).toHaveAttribute('href', '/jugadores/1')
    const sumar = screen.getByRole('form', { name: 'Sumar lo que jugó sin cuenta' })
    await userEvent.click(within(sumar).getByRole('button', { name: 'Sumar' }))
    expect(within(sumar).getByRole('alert')).toHaveTextContent('Elegí un nombre.')
    await userEvent.selectOptions(within(sumar).getByRole('combobox'), await within(sumar).findByRole('option', { name: 'Rodri A., Antigua' }))
    await userEvent.click(within(sumar).getByRole('button', { name: 'Sumar' }))
    expect(await screen.findByText('Listo. Los resultados de Rodri A. ahora son de Rodrigo Alarcón.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: `Separar ${NOMBRES[15]}` }))
    expect(await screen.findByText(`Listo. ${NOMBRES[15]} quedó aparte de la cuenta de Rodrigo Alarcón.`)).toBeInTheDocument()
  })
})

describe('Admin · Pendientes', () => {
  it('suma un historial, y no deja si jugaron el mismo evento', async () => {
    renderizarEn('/admin/pendientes')
    await userEvent.click(await screen.findByRole('link', { name: /Julián/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Julián y Juli jugaron el mismo evento: Liga de los viernes, fecha 3.')
    expect(screen.queryByRole('button', { name: 'Es la misma persona' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Rechazar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Rechazar' }))
    expect(screen.getByText('Escribí el motivo.')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('textbox', { name: 'Por qué lo rechazás' }), 'No sos vos')
    await userEvent.click(screen.getByRole('button', { name: 'Rechazar' }))
    expect(await screen.findByText('Pedido rechazado. Le avisamos a julian por mail.')).toBeInTheDocument()

    await userEvent.click(await screen.findByRole('link', { name: /Nicolás/ }))
    expect(await screen.findByRole('region', { name: 'Quiere sumar' })).toHaveTextContent('Liga de Antigua, fecha 424 de noviembre3.º')
    await userEvent.click(screen.getByRole('button', { name: 'Es la misma persona' }))
    expect(await screen.findByText('Listo. Los resultados de Nico P. ahora son de Nicolás.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('list', { name: 'Historiales' })).not.toBeInTheDocument())
  })
})

describe('Admin · Entretienda (B19)', () => {
  it('cambia las ligas que suma un torneo, con dos o más', async () => {
    await api.aprobarLiga(2)
    renderizarEn('/admin/entretienda')
    await userEvent.click(await screen.findByRole('link', { name: /Temporada I/ }))
    const elegidas = await screen.findAllByRole('checkbox', { checked: true })
    for (const c of elegidas) await userEvent.click(c)
    expect(screen.getByText('Ninguna elegida')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(screen.getByText('Elegí al menos 2 ligas.')).toBeInTheDocument()
    const todas = screen.getAllByRole('checkbox')
    await userEvent.click(todas[0])
    await userEvent.click(todas[1])
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument()
  })
})
