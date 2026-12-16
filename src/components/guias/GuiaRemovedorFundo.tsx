import React from 'react';
import { Lista } from './Guia';

/** Dicas para a foto que vai ser recortada. Server Component: o texto sai no HTML, sem depender de JavaScript. */
export function GuiaRemovedorFundo() {
  return (
    <Lista>
      <li>Fundo liso: uma parede, uma mesa ou um papel de uma cor só ajudam o recorte.</li>
      <li>Boa luz: tire a foto perto de uma janela, sem sombra forte em cima do objeto.</li>
      <li>Objeto inteiro na foto: não corte as bordas do produto nem da pessoa.</li>
      <li>Logo em fundo de uma cor só: o recorte fica limpo e a borda sai nítida.</li>
    </Lista>
  );
}
