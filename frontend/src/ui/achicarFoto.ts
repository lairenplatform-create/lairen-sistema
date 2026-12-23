import { ApiError } from '../api/cliente'

/** Recorta la foto al medio con la forma del perfil y la achica: la del celular pesa varios MB y el back acepta 300 KB. */
export async function achicarFoto(archivo: File): Promise<Blob> {
  const [ancho, alto] = [360, 440]
  const imagen = await createImageBitmap(archivo).catch(() => { throw new ApiError(400, 'Foto', 'No se puede abrir ese archivo. Probá con una foto JPG o PNG.') })
  const escala = Math.max(ancho / imagen.width, alto / imagen.height)
  const lienzo = document.createElement('canvas')
  lienzo.width = ancho
  lienzo.height = alto
  const pincel = lienzo.getContext('2d')!
  pincel.fillStyle = '#17130c' // el JPG no tiene transparencia
  pincel.fillRect(0, 0, ancho, alto)
  pincel.drawImage(imagen, (ancho - imagen.width * escala) / 2, (alto - imagen.height * escala) / 2, imagen.width * escala, imagen.height * escala)
  return new Promise((listo, falla) =>
    lienzo.toBlob((b) => (b ? listo(b) : falla(new Error('No se pudo leer la foto'))), 'image/jpeg', 0.85))
}
