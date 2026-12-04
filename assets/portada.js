// Lógica pura de la portada (itervia-web#18). Sin DOM, para poder probarla con node --test.

/** Los primeros `n` lugares que ya traen foto publicada, en el mismo orden en que llegan. */
export function lugaresConFoto(places, n = 3) {
  return (places ?? []).filter(p => (p?.photos ?? []).some(Boolean)).slice(0, n);
}
