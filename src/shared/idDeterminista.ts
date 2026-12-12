/**
 * @fileoverview Un UUID (con forma de v4) que sale siempre igual de la misma semilla.
 * @module Contracts/Shared
 *
 * Es el mismo algoritmo que `deterministicUuidV4` de la nube y `IdDeterminista.DeSemilla` del
 * escritorio, y las pruebas fijan los mismos vectores en los tres. Sirve para que dos puntas que
 * crean «la misma cosa» sin hablarse (la web y una computadora sin internet) le pongan el mismo id,
 * y el sync no las duplique.
 */
export function idDeterminista(semilla: string): string {
    let h1 = 1779033703;
    let h2 = 3144134277;
    let h3 = 1013904242;
    let h4 = 2773480762;
    for (let i = 0; i < semilla.length; i++) {
        const k = semilla.charCodeAt(i);
        h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
        h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
        h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
        h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
    }
    h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
    h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
    h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
    h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);

    const bytes = new Uint8Array(16);
    const words = [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
    for (let i = 0; i < 4; i++) {
        bytes[i * 4] = (words[i]! >>> 24) & 0xff;
        bytes[i * 4 + 1] = (words[i]! >>> 16) & 0xff;
        bytes[i * 4 + 2] = (words[i]! >>> 8) & 0xff;
        bytes[i * 4 + 3] = words[i]! & 0xff;
    }
    bytes[6] = (bytes[6]! & 0x0f) | 0x40;
    bytes[8] = (bytes[8]! & 0x3f) | 0x80;

    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
