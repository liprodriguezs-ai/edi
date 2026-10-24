/**
 * A dónde vuelve el super admin al terminar una impersonación. Es una recarga
 * completa: el token de impersonación vive sólo en memoria, así que al recargar
 * la cookie de refresh (que sigue siendo la del super admin) restaura su sesión.
 */
export const IMPERSONATION_EXIT_PATH = '/user'
