import { expect, it } from 'vitest'
import { enlaceCsv } from './csv'

it('separa con punto y coma, escapa las comillas y no deja pasar fórmulas', () => {
  const texto = decodeURIComponent(enlaceCsv([['Jugador', 'Motivo'], ['Ana "Nita" Gómez', 'Liga; final'], ['=HYPERLINK("x")', '-1']]).split(',').slice(1).join(','))
  expect(texto).toBe('\uFEFF"Jugador";"Motivo"\r\n"Ana ""Nita"" Gómez";"Liga; final"\r\n"\'=HYPERLINK(""x"")";"\'-1"')
})
