/**
 * Normaliza nombres (clientes, etc.) de forma automática al guardar:
 * - Quita acentos/tildes y diéresis (á/é/í/ó/ú/ü → A/E/I/O/U)
 * - Conserva la letra Ñ (es letra propia del español, no tilde vocal)
 * - Convierte a MAYÚSCULAS y colapsa espacios repetidos
 *
 * Ejemplos:
 * - "Diego Hernández" -> "DIEGO HERNANDEZ"
 * - "María José Peña" -> "MARIA JOSE PEÑA"
 * - "  constructora güigüe  c.a. " -> "CONSTRUCTORA GUIGUE C.A."
 */
export function normalizeCustomerName(raw: string): string {
  return String(raw ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[ñÑ]/g, '\u0000')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u0000/g, 'Ñ')
    .toUpperCase();
}
