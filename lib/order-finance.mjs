// Todos os valores em centavos inteiros. Não arredondar pagamentos recebidos.
export function canReceive(total,received,amount){
  return [total,received,amount].every(Number.isSafeInteger)&&
    total>0&&total<=999999999999&&received>=0&&received<=total&&amount>0&&amount<=total-received;
}
