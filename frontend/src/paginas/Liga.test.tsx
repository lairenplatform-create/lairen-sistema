import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderizarEn } from '../test/renderizar'
import { entrarComo } from '../test/sesiones'

describe('B16 · ligas', () => {
  it('la página pública muestra las reglas, la tabla y se llega desde la tienda', async () => {
    renderizarEn('/ligas/1')
    expect(await screen.findByRole('heading', { name: 'Liga de verano' })).toBeInTheDocument()
    const tabla = screen.getByRole('list', { name: 'Tabla de la liga' })
    const primero = within(tabla).getByRole('button', { name: '1.º Lucas Ferreyra, 1 fecha, 14 puntos' })
    await userEvent.click(primero)
    expect(primero.closest('li')).toHaveTextContent('Fecha 114')
    await userEvent.click(screen.getByRole('button', { name: 'Fechas' }))
    await userEvent.click(screen.getByRole('button', { name: /^Fecha 1/ }))
    expect(screen.getByRole('list', { name: 'Primeros de Fecha 1' })).toHaveTextContent('1Lucas Ferreyra142Martina Ríos7')
    await userEvent.click(screen.getByRole('button', { name: 'Cómo suma' }))
    expect(screen.getByRole('list', { name: 'Reglas' })).toHaveTextContent('3Por cada partido que ganás.')
    expect(screen.getByRole('list', { name: 'Reglas' })).toHaveTextContent('−1Tu peor fecha no cuenta.')
  })

  it('la lista de ligas marca la mía con mi puesto', async () => {
    entrarComo('JUGADOR')
    renderizarEn('/ligas')
    const mia = await screen.findByRole('link', { name: /Liga de verano/ })
    await waitFor(() => expect(mia).toHaveTextContent('1.º14 puntos'))
    expect(screen.getByRole('link', { name: /Clasificados/ })).toHaveAttribute('href', '/clasificados')
    await userEvent.click(screen.getByRole('button', { name: 'Mis ligas' }))
    expect(within(screen.getByRole('list', { name: 'Ligas' })).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/ligas/1', '/entretienda'])
  })

  it('la tienda crea una liga y carga un ajuste que se ve en la tabla', async () => {
    entrarComo('TIENDA', { token: 'token-de-tienda' })
    renderizarEn('/admin/tienda/ligas')
    await userEvent.click(await screen.findByRole('button', { name: 'Nueva liga' }))
    const nueva = screen.getByRole('form', { name: 'Nueva liga' })
    await userEvent.type(within(nueva).getByRole('textbox', { name: 'Nombre' }), 'Liga de invierno')
    await userEvent.click(within(nueva).getByRole('button', { name: 'Crear liga' }))
    expect(await screen.findByRole('region', { name: 'Liga de invierno' })).toBeInTheDocument()

    const verano = screen.getByRole('region', { name: 'Liga de verano' })
    expect(within(verano).queryByRole('button', { name: 'Borrar Liga de verano' })).not.toBeInTheDocument() // arrancó
    const ajuste = await within(verano).findByRole('form', { name: 'Nuevo ajuste' })
    await userEvent.selectOptions(within(ajuste).getByRole('combobox', { name: 'Jugador' }), 'Martina Ríos')
    fireEvent.change(within(ajuste).getByRole('spinbutton', { name: 'Puntos' }), { target: { value: '-2' } })
    await userEvent.type(within(ajuste).getByRole('textbox', { name: 'Motivo' }), 'Llegó tarde')
    await userEvent.click(within(ajuste).getByRole('button', { name: 'Ajustar' }))
    await waitFor(() => expect(within(verano).getByRole('list', { name: 'Ajustes' })).toHaveTextContent('-2 Martina Ríos · Llegó tarde'))
  })

  it('B17: el admin rechaza una oficial, la tienda ve el motivo, la corrige y el admin la aprueba', async () => {
    entrarComo('ADMIN', { token: 'token-de-ejemplo' })
    renderizarEn('/admin/ligas')
    const oficial = await screen.findByRole('region', { name: 'Oficial 2027 · Antigua' })
    expect(oficial).toHaveTextContent('Oficial · 8 fechas · da pase al Nacional')
    await userEvent.click(within(oficial).getByRole('button', { name: 'Rechazar Oficial 2027' }))
    await userEvent.type(within(oficial).getByRole('textbox', { name: 'Motivo (lo ve la tienda)' }), 'Faltan los premios')
    await userEvent.click(within(oficial).getByRole('button', { name: 'Mandar rechazo' }))
    expect(await screen.findByText('No hay ligas esperando')).toBeInTheDocument()
    cleanup()

    entrarComo('TIENDA', { token: 'token-de-tienda' })
    renderizarEn('/admin/tienda/ligas')
    const suya = await screen.findByRole('region', { name: 'Oficial 2027' })
    expect(suya).toHaveTextContent('El admin la rechazó: Faltan los premios')
    expect(within(suya).queryByRole('link', { name: 'Ver tabla' })).not.toBeInTheDocument()
    await userEvent.click(within(suya).getByRole('button', { name: 'Corregir Oficial 2027' }))
    await userEvent.click(within(suya).getByRole('button', { name: 'Guardar y mandar' }))
    await waitFor(() => expect(suya).toHaveTextContent('Esperando al admin'))
    cleanup()

    entrarComo('ADMIN', { token: 'token-de-ejemplo' })
    renderizarEn('/admin/ligas')
    await userEvent.click(await screen.findByRole('button', { name: 'Aprobar Oficial 2027' }))
    expect(await screen.findByText('No hay ligas esperando')).toBeInTheDocument()
  })

  it('B18: la tienda cierra su liga y queda la tabla final; la oficial la cierra el admin', async () => {
    entrarComo('TIENDA', { token: 'token-de-tienda' })
    renderizarEn('/admin/tienda/ligas')
    const verano = await screen.findByRole('region', { name: 'Liga de verano' })
    expect(within(await screen.findByRole('region', { name: 'Oficial 2027' })).queryByRole('button', { name: 'Cerrar Oficial 2027' }))
      .not.toBeInTheDocument()
    await userEvent.click(within(verano).getByRole('button', { name: 'Cerrar Liga de verano' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cerrar liga' }))
    await userEvent.click(screen.getByRole('button', { name: 'Anteriores' }))
    const cerrada = await screen.findByRole('region', { name: 'Liga de verano' })
    expect(cerrada).toHaveTextContent('Terminada')
    expect(within(cerrada).queryByRole('form', { name: 'Nuevo ajuste' })).not.toBeInTheDocument()
    cleanup()

    renderizarEn('/ligas/1')
    expect(await screen.findByText('Terminada')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Tabla de la liga' })).getAllByRole('listitem')[0]).toHaveTextContent('Lucas Ferreyra')
    cleanup()

    entrarComo('ADMIN', { token: 'token-de-ejemplo' })
    renderizarEn('/admin/ligas')
    await userEvent.click(await screen.findByRole('button', { name: 'Aprobar Oficial 2027' }))
    const paraCerrar = await screen.findByRole('list', { name: 'Ligas para cerrar' })
    await userEvent.click(within(paraCerrar).getByRole('button', { name: 'Cerrar Oficial 2027' }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent('clasifican los primeros 4')
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cerrar liga' }))
    await waitFor(() => expect(screen.queryByRole('list', { name: 'Ligas para cerrar' })).not.toBeInTheDocument())

    // B21: el admin confirma los pases del regional
    const pases = await screen.findByRole('list', { name: 'Pases para confirmar' })
    expect(pases).toHaveTextContent('Regional Córdoba')
    expect(pases).toHaveTextContent('jugaron 12 · 2 pases al Nacional 2027')
    expect(pases).toHaveTextContent('1° Lucas Ferreyra, 3° Tomás Gil')
    await userEvent.click(within(pases).getByRole('button', { name: 'Confirmar pases de Regional Córdoba' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Confirmar pases' }))
    await waitFor(() => expect(screen.queryByRole('list', { name: 'Pases para confirmar' })).not.toBeInTheDocument())

    // B22: un pase extra a la liga cerrada, que aparece en la lista pública
    const extra = screen.getByRole('form', { name: 'Pases extra' })
    await userEvent.selectOptions(within(extra).getByLabelText('Evento o liga'), 'Oficial 2027 · Antigua')
    await userEvent.type(within(extra).getByLabelText('Motivo (opcional)'), 'Invitación')
    await userEvent.click(within(extra).getByRole('button', { name: 'Sumar pases' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Pase para Martina Ríos.')
    cleanup()
    renderizarEn('/clasificados')
    const clasificados = await screen.findByRole('table', { name: 'Clasificados' })
    expect(within(clasificados).getAllByRole('row')[1]).toHaveTextContent('Martina RíosPase extra: Invitación')
    expect(within(clasificados).getByRole('link', { name: 'Rodrigo Alarcón' })).toHaveAttribute('href', '/jugadores/1')
    cleanup()

    // B20: cerrada con pase, la tienda elige el día del repechaje
    entrarComo('TIENDA', { token: 'token-de-tienda' })
    renderizarEn('/admin/tienda/ligas')
    const repechaje = await screen.findByRole('form', { name: 'Repechaje de Oficial 2027' })
    expect(screen.queryByRole('region', { name: 'Liga de verano' })).not.toBeInTheDocument()
    fireEvent.change(within(repechaje).getByLabelText('Día y hora'), { target: { value: '2027-03-06T18:00' } })
    await userEvent.click(within(repechaje).getByRole('button', { name: 'Armar repechaje' }))
    const oficial = screen.getByRole('region', { name: 'Oficial 2027' })
    await waitFor(() => expect(within(oficial).getByRole('link', { name: 'Ver repechaje' })).toHaveAttribute('href', '/admin/tienda/eventos/1'))
    expect(within(oficial).getByRole('status')).toHaveTextContent('Repechaje armado con 4 jugadores.')
    expect(screen.queryByRole('form', { name: 'Repechaje de Oficial 2027' })).not.toBeInTheDocument()
  })

  it('B23: el admin cierra la temporada y la lista de clasificados deja elegir la anterior', async () => {
    renderizarEn('/clasificados')
    expect(await screen.findByRole('heading', { name: 'Al Nacional 2027' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Temporada')).not.toBeInTheDocument()
    cleanup()

    entrarComo('ADMIN', { token: 'token-de-ejemplo' })
    renderizarEn('/admin/ligas')
    await userEvent.click(await screen.findByRole('button', { name: 'Cerrar la temporada 2027' }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Se abre la 2028')
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cerrar temporada' }))
    expect(await screen.findByRole('button', { name: 'Cerrar la temporada 2028' })).toBeInTheDocument()
    cleanup()

    renderizarEn('/clasificados')
    expect(await screen.findByRole('heading', { name: 'Al Nacional 2028' })).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('Temporada'), '2027')
    expect(await screen.findByRole('heading', { name: 'Al Nacional 2027' })).toBeInTheDocument()
  })

  it('B24: el admin suma un pase al Cónclave, que sale en su lista y no en la del Nacional', async () => {
    entrarComo('ADMIN', { token: 'token-de-ejemplo' })
    renderizarEn('/admin/ligas')
    const extra = await screen.findByRole('form', { name: 'Pases extra' })
    const origen = within(extra).getByLabelText('Evento o liga')
    const opcion = await waitFor(() => {
      const o = origen.querySelector<HTMLOptionElement>('option[value^="evento-"]')
      expect(o).not.toBeNull()
      return o!
    })
    await userEvent.selectOptions(origen, opcion)
    await userEvent.selectOptions(within(extra).getByLabelText('Pase a'), 'Cónclave')
    await userEvent.click(within(extra).getByRole('button', { name: 'Sumar pases' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Pase para Martina Ríos.')
    cleanup()

    renderizarEn('/clasificados')
    expect(await screen.findByRole('table', { name: 'Clasificados' })).not.toHaveTextContent('Martina Ríos')
    await userEvent.click(screen.getByRole('button', { name: 'Cónclave' }))
    const conclave = await screen.findByRole('table', { name: 'Clasificados al Cónclave' })
    expect(conclave).toHaveTextContent('Martina Ríos')
    expect(conclave).toHaveTextContent('Tomás GilPuesto 1 en Clasificatorio Sur')
    cleanup()

    renderizarEn('/jugadores/1')
    expect(await screen.findByText(/Clasificado\. Puesto 1 en Clasificatorio Sur/)).toBeInTheDocument()
    expect(screen.getByText(/Pase gratis por ganar una Copa/)).toBeInTheDocument()
  })

  it('el admin baja los clasificados para Excel; los demás no ven el botón', async () => {
    renderizarEn('/clasificados')
    await screen.findByRole('table', { name: 'Clasificados' })
    expect(screen.queryByRole('link', { name: 'Bajar para Excel' })).not.toBeInTheDocument()
    cleanup()

    entrarComo('ADMIN', { token: 'token-de-ejemplo' })
    renderizarEn('/clasificados')
    const bajar = await screen.findByRole('link', { name: 'Bajar para Excel' })
    expect(bajar).toHaveAttribute('download', 'clasificados-2027.csv')
    const texto = decodeURIComponent(bajar.getAttribute('href')!)
    expect(texto).toContain('"Rodrigo Alarcón";"Nacional";"Liga";"Clasificado en Liga de verano";""')
    expect(texto).toContain('"Tomás Gil";"Cónclave";"Torneo";"Puesto 1 en Clasificatorio Sur";""')
  })

  it('B23: el perfil muestra el puesto en el Nacional anterior', async () => {
    renderizarEn('/jugadores/1')
    expect(await screen.findByRole('list', { name: 'Clasificaciones' })).toHaveTextContent('Nacional 2026: 5.º')
  })
})
