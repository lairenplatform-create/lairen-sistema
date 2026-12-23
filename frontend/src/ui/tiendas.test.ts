import { expect, it } from 'vitest'
import { linkWhatsapp } from './tiendas'

it.each([
  ['+54 11 5555-0000', 'CABA', '5491155550000'], // sin el 9 no abre el chat de un celular
  ['+54 9 11 5555-0000', 'CABA', '5491155550000'],
  ['011 5555-0000', 'CABA', '5491155550000'],
  ['+598 99 123 456', 'Uruguay', '59899123456'],
])('%s de %s', (numero, provincia, link) => expect(linkWhatsapp(numero, provincia)).toBe(`https://wa.me/${link}`))
