import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { api } from '../api/endpoints'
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

  it('la tienda crea una liga con sus fechas, abre una, la corre y agrega otra', async () => {
    entrarComo('TIENDA', { token: 'token-de-tienda' })
    renderizarEn('/admin/tienda/ligas')
    await userEvent.click(await screen.findByRole('link', { name: 'Crear liga' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Crear liga' }))
    expect(screen.getByText('Poné el nombre de la liga.')).toBeInTheDocument()
    expect(screen.getByText('Falta la fecha.')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Nombre'), 'Liga de invierno')
    fireEvent.change(screen.getByLabelText('Primera fecha'), { target: { value: '03/12/2100' } })
    fireEvent.change(screen.getByLabelText('Cuántas fechas'), { target: { value: '3' } })
    expect(screen.getByRole('status')).toHaveTextContent('3 fechas, del viernes 3 de diciembre al viernes 17 de diciembre.')
    await userEvent.click(screen.getByRole('button', { name: 'Crear liga' }))

    expect(await screen.findByText('Liga creada. Las 3 fechas ya están en Eventos.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Abrir inscripción' }))
    expect(await screen.findByText('Inscripción abierta. Ya se pueden anotar a la fecha 1.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Fecha 2/ }))
    fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: '2100-12-11' } })
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Fecha cambiada.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Fecha 2/ })).toHaveTextContent('Sáb11dic')
    await userEvent.click(screen.getByRole('button', { name: 'Agregar una fecha' }))
    expect(await screen.findByRole('button', { name: /Fecha 4/ })).toHaveTextContent('Vie24dic')
  })

  it('la tienda ajusta los puntos de un jugador desde la tabla', async () => {
    entrarComo('TIENDA', { token: 'token-de-tienda' })
    renderizarEn('/admin/tienda/ligas/1')
    await userEvent.click(await screen.findByRole('button', { name: /Martina Ríos/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Ajustar puntos' }))
    await userEvent.selectOptions(screen.getByLabelText('Qué hacer'), 'Restar')
    fireEvent.change(screen.getByLabelText('Puntos'), { target: { value: '2' } })
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Escribí el motivo.')
    await userEvent.type(screen.getByLabelText('Motivo'), 'Llegó tarde')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(screen.getByRole('button', { name: /Martina Ríos/ }).closest('li')).toHaveTextContent('−2Llegó tarde'))
    expect(screen.getByRole('button', { name: /Martina Ríos/ })).toHaveTextContent('5')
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
    const suya = await screen.findByRole('link', { name: /Oficial 2027/ })
    expect(suya).toHaveTextContent('No la aprobaron: Faltan los premios')
    await userEvent.click(suya)
    await userEvent.click(await screen.findByRole('link', { name: 'Editar' }))
    fireEvent.change(await screen.findByLabelText('Primera fecha'), { target: { value: '03/12/2100' } })
    await userEvent.click(screen.getByRole('button', { name: 'Pedir aprobación' }))
    expect(await screen.findByText(/^Pedido enviado/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Oficial 2027/ })).toHaveTextContent('8 fechas. Esperando que la apruebe un admin.')
    cleanup()

    entrarComo('ADMIN', { token: 'token-de-ejemplo' })
    renderizarEn('/admin/ligas')
    await userEvent.click(await screen.findByRole('button', { name: 'Aprobar Oficial 2027' }))
    expect(await screen.findByText('No hay ligas esperando')).toBeInTheDocument()
  })

  it('la tienda cierra una liga con pase, arma el repechaje y la puede reabrir', async () => {
    entrarComo('ADMIN', { token: 'token-de-ejemplo' })
    renderizarEn('/admin/ligas')
    await userEvent.click(await screen.findByRole('button', { name: 'Aprobar Oficial 2027' }))
    await screen.findByText('No hay ligas esperando')
    cleanup()

    entrarComo('TIENDA', { token: 'token-de-tienda' })
    await api.sumarFecha(2, 7) // ya jugada
    renderizarEn('/admin/tienda/ligas/2')
    await userEvent.click(await screen.findByRole('button', { name: 'Cerrar la liga' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Gana Lucas Ferreyra con 14 puntos. Después armás el repechaje.')
    await userEvent.click(screen.getByRole('button', { name: 'Sí, cerrarla' }))
    const pase = await screen.findByRole('region', { name: 'Pases al Nacional' })
    expect(pase).toHaveTextContent('Pase directoLucas Ferreyra')
    await waitFor(() => expect(within(pase).getByRole('list', { name: 'Juegan el repechaje' })).toHaveTextContent('Martina Ríos2.º en la liga, 7 puntos'))
    fireEvent.change(within(pase).getByLabelText('Día del repechaje'), { target: { value: '2027-03-06' } })
    await userEvent.click(within(pase).getByRole('button', { name: 'Crear el repechaje' }))
    expect(await within(pase).findByRole('status')).toHaveTextContent('Repechaje creado para el sábado 6 de marzo.')
    await userEvent.click(screen.getByRole('button', { name: 'Reabrir la liga' }))
    expect(await screen.findByText('La liga está abierta otra vez.')).toBeInTheDocument()
  })

  it('B21 y B22: el admin confirma los pases de un regional y suma uno extra a una liga cerrada', async () => {
    entrarComo('TIENDA', { token: 'token-de-tienda' })
    await api.cerrarLiga(1)
    cleanup()
    entrarComo('ADMIN', { token: 'token-de-ejemplo' })
    renderizarEn('/admin/ligas')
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
    await userEvent.selectOptions(within(extra).getByLabelText('Evento o liga'), 'Liga de verano · Antigua')
    await userEvent.type(within(extra).getByLabelText('Motivo (opcional)'), 'Invitación')
    await userEvent.click(within(extra).getByRole('button', { name: 'Sumar pases' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Pase para Martina Ríos.')
    cleanup()
    renderizarEn('/clasificados')
    const clasificados = await screen.findByRole('table', { name: 'Clasificados' })
    expect(within(clasificados).getAllByRole('row')[1]).toHaveTextContent('Martina RíosPase extra: Invitación')
    expect(within(clasificados).getByRole('link', { name: 'Rodrigo Alarcón' })).toHaveAttribute('href', '/jugadores/1')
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
