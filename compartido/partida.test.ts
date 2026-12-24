import { describe, expect, it } from 'vitest';
import { destinosLegales, enEspanol, estadoDe, reproducir } from './partida.ts';
import type { Jugada } from './protocolo.ts';

const jugar = (texto: string) =>
  reproducir(
    texto.split(' ').map(
      (t): Jugada => ({ desde: t.slice(0, 2), hasta: t.slice(2, 4), corona: (t[4] as Jugada['corona']) || undefined }),
    ),
  );

describe('partida', () => {
  it('empieza con las blancas', () => {
    expect(estadoDe(reproducir([]))).toBe('Juegan las blancas.');
  });
  it('permite el enroque y la captura al paso', () => {
    expect(jugar('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1').get('g1')).toEqual({ type: 'k', color: 'w' });
    expect(jugar('e2e4 a7a6 e4e5 d7d5 e5d6').get('d5')).toBeUndefined();
  });
  it('corona con la pieza elegida', () => {
    expect(jugar('a2a4 b7b5 a4b5 a7a6 b5a6 h7h6 a6a7 h6h5 a7b8n').get('b8')).toEqual({ type: 'n', color: 'w' });
  });
  it('reconoce el mate y la triple repetición', () => {
    expect(estadoDe(jugar('f2f3 e7e5 g2g4 d8h4'))).toBe('Jaque mate. Ganan las negras.');
    expect(estadoDe(jugar('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8'))).toBe('Tablas por triple repetición.');
  });
  it('rechaza una jugada ilegal', () => {
    expect(() => jugar('e2e5')).toThrow();
    expect(destinosLegales(reproducir([]), 'e2').map((m) => m.to)).toEqual(['e3', 'e4']);
  });
  it('escribe las jugadas en español', () => {
    expect(['Nf3', 'exd8=Q+', 'O-O', 'Rxb1#'].map(enEspanol)).toEqual(['Cf3', 'exd8=D+', 'O-O', 'Txb1#']);
  });
});
