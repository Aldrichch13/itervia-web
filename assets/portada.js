// Función pura de la portada (sin DOM, para probarla en Node).
/** Primeros `n` lugares con al menos una foto: la tira junto al botón de descarga. */
export function conFoto(places, n = 3) {
  return (places ?? []).filter(p => (p.photos ?? []).some(Boolean)).slice(0, n);
}
