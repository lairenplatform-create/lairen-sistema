/**
 * Link de descarga de un archivo que abre Excel: CSV con punto y coma (lo que espera en español) y BOM, para los acentos.
 * Los nombres los escriben los jugadores: un texto que empieza como fórmula va con apóstrofo, así Excel no la ejecuta.
 */
export function enlaceCsv(filas: string[][]) {
  const celda = (texto: string) => `"${(/^\s*[=+\-@]/.test(texto) ? `'${texto}` : texto).replaceAll('"', '""')}"`
  return `data:text/csv;charset=utf-8,${encodeURIComponent(`\uFEFF${filas.map((f) => f.map(celda).join(';')).join('\r\n')}`)}`
}
