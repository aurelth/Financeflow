import { describe, it, expect } from 'vitest'
import {
  formatMoney,
  formatMoneyValue,
  getMoneyFormat,
  padMoney,
  parseMoneyText,
  parsePastedMoney,
} from '@/lib/money'

const br = getMoneyFormat('pt-BR')
const us = getMoneyFormat('en-US')
const es = getMoneyFormat('es-ES')
const fr = getMoneyFormat('fr-FR')

// Digita caractere a caractere no fim do campo, como a pessoa faria
function typeAll(keys: string, cfg = br) {
  let text = ''
  let caret = 0
  for (const key of keys) {
    const raw = text.slice(0, caret) + key + text.slice(caret)
    const result = formatMoney(raw, caret + 1, cfg, key)
    text  = result.text
    caret = result.caret
  }
  return { text, caret }
}

describe('getMoneyFormat', () => {
  it('deve usar os separadores do idioma', () => {
    expect(br).toEqual({ dec: ',', thou: '.', alt: '.' })
    expect(us).toEqual({ dec: '.', thou: ',', alt: null })
    expect(es).toEqual({ dec: ',', thou: '.', alt: '.' })
    expect(fr).toEqual({ dec: ',', thou: ' ', alt: '.' })
  })

  it('deve cair em en-US para idioma desconhecido', () => {
    expect(getMoneyFormat('xx-XX')).toEqual(us)
  })
})

describe('formatMoney — digitação', () => {
  it('deve formatar 3617,39 como 3.617,39 com o cursor no fim', () => {
    const { text, caret } = typeAll('3617,39')
    expect(text).toBe('3.617,39')
    expect(caret).toBe(text.length)
  })

  it('deve permitir apagar tudo (campo vazio)', () => {
    expect(formatMoney('', 0, br, null).text).toBe('')
  })

  it('deve remover zeros à esquerda e deixar apagar o zero', () => {
    expect(formatMoney('05', 2, br, '5').text).toBe('5')
    expect(formatMoney('0', 1, br, '0').text).toBe('0')
  })

  it('deve completar 0 antes da vírgula digitada primeiro', () => {
    expect(formatMoney(',5', 2, br, '5').text).toBe('0,5')
  })

  it('deve aceitar no máximo 2 casas decimais', () => {
    expect(formatMoney('3.617,399', 9, br, '9').text).toBe('3.617,39')
  })

  it('deve ignorar a segunda vírgula', () => {
    expect(formatMoney('3.617,3,9', 9, br, '9').text).toBe('3.617,39')
  })

  it('deve aceitar no máximo 13 dígitos inteiros', () => {
    expect(formatMoney('1234567890123456', 16, br, '6').text).toBe('1.234.567.890.123')
  })

  it('deve ignorar letras e símbolos', () => {
    expect(formatMoney('abc', 3, br, 'c').text).toBe('')
    expect(formatMoney('12a', 3, br, 'a').text).toBe('12')
  })

  it('deve tratar o ponto do teclado numérico digitado como separador decimal', () => {
    expect(formatMoney('3617.', 5, br, '.').text).toBe('3.617,')
    expect(typeAll('3617.39').text).toBe('3.617,39')
  })

  it('deve ignorar pontos antigos (milhar) que não foram digitados agora', () => {
    expect(formatMoney('3.617', 5, br, null).text).toBe('3.617')
    expect(formatMoney('3.617.5', 7, br, '5').text).toBe('36.175')
  })

  it('deve manter o cursor no lugar ao apagar um separador de milhar', () => {
    // "3.617" com Backspace sobre o ponto: o input fica "3617" e o cursor logo após o 3
    const result = formatMoney('3617', 1, br, null)
    expect(result.text).toBe('3.617')
    expect(result.caret).toBe(1)
  })

  it('deve manter o cursor ao digitar no meio do número', () => {
    const result = formatMoney('39.617', 2, br, '9')
    expect(result.text).toBe('39.617')
    expect(result.caret).toBe(2)
  })

  it('deve avançar o cursor por cima do novo separador de milhar', () => {
    const result = formatMoney('9999', 4, br, '9')
    expect(result.text).toBe('9.999')
    expect(result.caret).toBe(5)
  })
})

describe('formatMoney — sinal negativo', () => {
  it('deve aceitar o menos digitado', () => {
    const result = formatMoney('-3617', 5, br, null)
    expect(result.text).toBe('-3.617')
    expect(result.neg).toBe(true)
  })

  it('deve alternar o sinal a cada menos (dois menos = positivo)', () => {
    const result = formatMoney('--3617', 6, br, null)
    expect(result.text).toBe('3.617')
    expect(result.neg).toBe(false)
  })

  it('deve mover o menos digitado no meio para o início', () => {
    expect(formatMoney('36-17', 3, br, '-').text).toBe('-3.617')
  })
})

describe('formatMoney — outros idiomas', () => {
  it('en-US usa vírgula de milhar e ponto decimal', () => {
    expect(formatMoney('3617.39', 7, us, null).text).toBe('3,617.39')
    expect(typeAll('3617.39', us).text).toBe('3,617.39')
  })

  it('en-US ignora a vírgula digitada', () => {
    expect(typeAll('1,234', us).text).toBe('1,234')
  })

  it('fr-FR usa espaço de milhar e vírgula decimal', () => {
    expect(formatMoney('3617,39', 7, fr, null).text).toBe('3 617,39')
  })

  it('es-ES usa ponto de milhar e vírgula decimal', () => {
    expect(typeAll('3617,39', es).text).toBe('3.617,39')
  })
})

describe('padMoney', () => {
  it('deve completar os centavos', () => {
    expect(padMoney('3.617', br)).toBe('3.617,00')
    expect(padMoney('3.617,3', br)).toBe('3.617,30')
    expect(padMoney('3.617,', br)).toBe('3.617,00')
    expect(padMoney('3.617,39', br)).toBe('3.617,39')
  })

  it('deve transformar vazio e só o menos em 0,00', () => {
    expect(padMoney('', br)).toBe('0,00')
    expect(padMoney('-', br)).toBe('0,00')
  })

  it('deve transformar -0 em 0,00 e manter negativos reais', () => {
    expect(padMoney('-0', br)).toBe('0,00')
    expect(padMoney('-0,00', br)).toBe('0,00')
    expect(padMoney('-12', br)).toBe('-12,00')
  })

  it('deve usar o separador decimal do idioma', () => {
    expect(padMoney('', us)).toBe('0.00')
    expect(padMoney('5', us)).toBe('5.00')
  })
})

describe('parsePastedMoney', () => {
  it.each([
    ['R$ 3.617,39', '3617,39'],
    ['3617.39', '3617,39'],
    ['3,617.39', '3617,39'],
    ['3.617', '3617'],
    ['1.234.567', '1234567'],
    ['1,234,567', '1234567'],
    ['3617,5', '3617,5'],
    ['3617,', '3617,'],
    ['-R$ 12,50', '-12,50'],
    ['−12,50', '-12,50'],
    ['3 617,39', '3617,39'],
    ['1,5', '1,5'],
  ])('deve entender %s como %s (pt-BR)', (pasted, expected) => {
    expect(parsePastedMoney(pasted, br)).toBe(expected)
  })

  it('deve usar o separador decimal do idioma', () => {
    expect(parsePastedMoney('3617.39', us)).toBe('3617.39')
    expect(parsePastedMoney('3.617,39', us)).toBe('3617.39')
  })

  it('deve devolver vazio quando não há número', () => {
    expect(parsePastedMoney('abc', br)).toBe('')
  })
})

describe('parseMoneyText', () => {
  it('deve converter o texto do campo em número', () => {
    expect(parseMoneyText('3.617,39', br)).toBe(3617.39)
    expect(parseMoneyText('-734,80', br)).toBe(-734.8)
    expect(parseMoneyText('3,617.39', us)).toBe(3617.39)
    expect(parseMoneyText('3 617,39', fr)).toBe(3617.39)
  })

  it('deve valer 0 para vazio, só o menos e vírgula solta', () => {
    expect(parseMoneyText('', br)).toBe(0)
    expect(parseMoneyText('-', br)).toBe(0)
    expect(parseMoneyText(',', br)).toBe(0)
  })

  it('não deve devolver -0', () => {
    expect(Object.is(parseMoneyText('-0,00', br), 0)).toBe(true)
  })

  it('deve entender o texto parcial da digitação', () => {
    expect(parseMoneyText('12,', br)).toBe(12)
    expect(parseMoneyText('0,5', br)).toBe(0.5)
  })

  it('deve suportar o limite de 13 dígitos inteiros e 2 decimais', () => {
    expect(parseMoneyText('9.999.999.999.999,99', br)).toBe(9_999_999_999_999.99)
  })
})

describe('formatMoneyValue', () => {
  it('deve formatar sempre com 2 decimais e milhar', () => {
    expect(formatMoneyValue(3617.39, br)).toBe('3.617,39')
    expect(formatMoneyValue(0, br)).toBe('0,00')
    expect(formatMoneyValue(5, br)).toBe('5,00')
    expect(formatMoneyValue(-734.8, br)).toBe('-734,80')
    expect(formatMoneyValue(1234567.5, us)).toBe('1,234,567.50')
    expect(formatMoneyValue(3617.39, fr)).toBe('3 617,39')
  })

  it('não deve mostrar menos em valores que arredondam para zero', () => {
    expect(formatMoneyValue(-0.001, br)).toBe('0,00')
  })

  it('deve ser o inverso de parseMoneyText', () => {
    for (const value of [0, 0.01, 12.5, 3617.39, -734.8, 9_999_999_999_999.99]) {
      expect(parseMoneyText(formatMoneyValue(value, br), br)).toBe(value)
    }
  })
})
