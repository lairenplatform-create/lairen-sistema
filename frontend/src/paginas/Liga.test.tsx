import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { api } from '../api/endpoints'
import { renderizarEn } from '../test/renderizar'
import { entrarComo } from '../test/sesiones'

async function aprobarLaOficial() {
  await userEvent.click(await screen.findByRole('link', { name: /Oficial 2027/ }))
  await userEvent.click(await screen.findByRole('button', { name: 'Aprobar liga' }))
  await screen.findByText(/^Oficial 2027 ya está publicada/)
}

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
    renderizarEn('/admin/pendientes')
    await userEvent.click(await screen.findByRole('link', { name: /Oficial 2027Antigua, da pase al Nacional/ }))
    expect(await screen.findByText('Sí: el campeón y el que gane el repechaje')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Rechazar' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Por qué lo rechazás' }), 'Faltan los premios')
    await userEvent.click(screen.getByRole('button', { name: 'Rechazar' }))
    expect(await screen.findByText('Pedido rechazado. Le avisamos a mara por mail.')).toBeInTheDocument()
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
    renderizarEn('/admin/pendientes')
    await aprobarLaOficial()
  })

  it('la tienda borra una liga que no empezó, preguntando antes; si empezó, no se ofrece', async () => {
    entrarComo('TIENDA', { token: 'token-de-tienda' })
    renderizarEn('/admin/tienda/ligas/2/editar')
    await userEvent.click(await screen.findByRole('button', { name: 'Borrar la liga' }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent('¿Borrás Oficial 2027?')
    await userEvent.click(screen.getByRole('button', { name: 'Sí, borrarla' }))
    expect(await screen.findByText('Borraste Oficial 2027.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('link', { name: /Oficial 2027/ })).not.toBeInTheDocument())
    cleanup()
    renderizarEn('/admin/tienda/ligas/1/editar')
    expect(await screen.findByRole('button', { name: 'Guardar cambios' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Borrar la liga' })).not.toBeInTheDocument()
  })

  it('la tienda cierra una liga con pase, arma el repechaje y la puede reabrir', async () => {
    entrarComo('ADMIN', { token: 'token-de-ejemplo' })
    renderizarEn('/admin/pendientes')
    await aprobarLaOficial()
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

  it('B23: el admin cierra la temporada y la lista de clasificados deja elegir la anterior', async () => {
    renderizarEn('/clasificados')
    expect(await screen.findByRole('heading', { name: 'Al Nacional 2027' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Temporada')).not.toBeInTheDocument()
    cleanup()

    entrarComo('ADMIN', { token: 'token-de-ejemplo' })
    renderizarEn('/admin/clasificados')
    await userEvent.click(await screen.findByRole('button', { name: 'Cerrar la temporada 2027' }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent('da pases para el Nacional 2028')
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Sí, cerrarla' }))
    expect(await screen.findByRole('button', { name: 'Cerrar la temporada 2028' })).toBeInTheDocument()
    cleanup()

    renderizarEn('/clasificados')
    expect(await screen.findByRole('heading', { name: 'Al Nacional 2028' })).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('Temporada'), '2027')
    expect(await screen.findByRole('heading', { name: 'Al Nacional 2027' })).toBeInTheDocument()
  })

  it('B24: los del Cónclave salen en su lista y en su perfil', async () => {
    renderizarEn('/clasificados')
    await userEvent.click(await screen.findByRole('button', { name: 'Cónclave' }))
    const conclave = await screen.findByRole('table', { name: 'Clasificados al Cónclave' })
    expect(conclave).toHaveTextContent('Tomás GilPuesto 1 en Clasificatorio Sur')
    cleanup()

    renderizarEn('/jugadores/1')
    expect(await screen.findByText(/Clasificado\. Puesto 1 en Clasificatorio Sur/)).toBeInTheDocument()
    expect(screen.getByText(/Pase gratis por ganar una Copa/)).toBeInTheDocument()
  })

  it('el admin baja los clasificados para Excel; los demás no ven el botón', async () => {
    renderizarEn('/clasificados')
    await screen.findByRole('table', { name: 'Clasificados' })
    expect(screen.queryByRole('link', { name: /Descargar Excel/ })).not.toBeInTheDocument()
    cleanup()

    entrarComo('ADMIN', { token: 'token-de-ejemplo' })
    renderizarEn('/clasificados')
    const bajar = await screen.findByRole('link', { name: /Descargar Excel/ })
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
