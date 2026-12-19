// ?embed=1 → vista de solo lectura en memoria (iframes del portafolio y capturas).
export const IS_EMBED = new URLSearchParams(window.location.search).get('embed') === '1';
