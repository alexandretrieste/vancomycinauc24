// Caso de referência: paciente simulado, 1 compartimento, em equilíbrio.
//   V = 50 L, CL = 4 L/h -> k = 4 / 50 = 0,08 h-1
//   Dose 1000 mg a cada 12 h, infusão de 1 h
//   Cmax real = (1000 / 1) / (0,08 x 50) x (1 - e^-0,08) / (1 - e^-0,96) = 31,147 mg/L
//   Cmin real = 31,147 x e^(-0,08 x 11) = 12,919 mg/L
//   AUC24 verdadeira = (1000 / 4) x (24 / 12) = 500 mg.h/L
// Coletas: pico 1 h após o FIM da infusão (T1 = 1); vale 9,5 h após o pico (T2 = 9,5),
// ou seja, 11,5 h após o início da infusão.
//   Pico medido = 31,147 x e^(-0,08 x 1) = 28,75 mg/L (arredondado)
//   Vale medido = 31,147 x e^(-0,08 x 10,5) = 13,45 mg/L (arredondado)

import {
  calcularKe,
  calcularPicoReal,
  calcularValeReal,
  calcularAUCinf,
  calcularAUCelim,
  calcularAUC24,
  calcularVd,
  calcularPicoPrevisto,
  calcularValePrevisto,
  calcularAUC24Prevista,
  validarEntradas,
  validarPredicao
} from '../controller/formulas.js'

const PICO = 28.75
const VALE = 13.45
const T1 = 1
const T2 = 9.5
const TINF = 1
const TAU = 12
const DOSE = 1000

// ke = ln(28,75 / 13,45) / 9,5 = 0,759584 / 9,5 = 0,079956... -> 0,07996
const KE = calcularKe(PICO, VALE, T2)
// Pico real = 28,75 x e^(0,07996 x 1) = 31,143
const PICO_REAL = calcularPicoReal(PICO, KE, T1)
// Vale real = 13,45 x e^(-0,07996 x (12 - 1 - 1 - 9,5)) = 13,45 x e^(-0,03998) = 12,923
const VALE_REAL = calcularValeReal(VALE, KE, TAU, TINF, T1, T2)

test('ke usa só o intervalo entre as coletas (T2)', () => {
  expect(KE).toBeCloseTo(0.07996, 4)
})

test('pico real volta T1 horas até o fim da infusão', () => {
  expect(PICO_REAL).toBeCloseTo(31.143, 2)
})

test('vale real avança até o fim do intervalo', () => {
  expect(VALE_REAL).toBeCloseTo(12.923, 2)
})

test('AUCinf = (pico real + vale real) / 2 x Tinf', () => {
  // (31,143 + 12,923) / 2 x 1 = 22,033
  expect(calcularAUCinf(PICO_REAL, VALE_REAL, TINF)).toBeCloseTo(22.033, 2)
})

test('AUCelim = (pico real - vale real) / ke', () => {
  // (31,143 - 12,923) / 0,07996 = 227,86
  expect(calcularAUCelim(PICO_REAL, VALE_REAL, KE)).toBeCloseTo(227.86, 1)
})

test('AUC24 recupera a AUC verdadeira de 500 do paciente simulado', () => {
  // (22,033 + 227,86) x 24 / 12 = 499,78 (o trapézio linear da infusão erra < 0,1%)
  const auc24 = calcularAUC24(calcularAUCinf(PICO_REAL, VALE_REAL, TINF), calcularAUCelim(PICO_REAL, VALE_REAL, KE), TAU)
  expect(auc24).toBeCloseTo(499.78, 1)
})

test('AUC24 com valores redondos', () => {
  // (55 + 65) x 24 / 8 = 360
  expect(calcularAUC24(55, 65, 8)).toBeCloseTo(360, 6)
})

test('Vd (Sawchuk-Zaske) recupera os 50 L do paciente simulado', () => {
  // 1000 x (1 - e^-0,07996) / (1 x 0,07996 x (31,143 - 12,923 x e^-0,07996)) = 50,02 L
  expect(calcularVd(DOSE, KE, TINF, PICO_REAL, VALE_REAL)).toBeCloseTo(50.02, 1)
})

test('mesmo esquema: pico e vale previstos reproduzem os reais', () => {
  const vd = calcularVd(DOSE, KE, TINF, PICO_REAL, VALE_REAL)
  const pico = calcularPicoPrevisto(DOSE, vd * KE, KE, TINF, TAU)
  expect(pico).toBeCloseTo(PICO_REAL, 6)
  expect(calcularValePrevisto(pico, KE, TINF, TAU)).toBeCloseTo(VALE_REAL, 6)
})

test('AUC24 prevista acompanha a dose diária, inclusive quando muda o intervalo', () => {
  // 1000 mg a cada 12 h = 2000 mg/dia, AUC 500
  // 1000 mg a cada 8 h = 3000 mg/dia -> 500 x 3000 / 2000 = 750
  expect(calcularAUC24Prevista(500, 1000, 12, 1000, 8)).toBeCloseTo(750, 6)
  // 1500 mg a cada 12 h = 3000 mg/dia -> 750
  expect(calcularAUC24Prevista(500, 1000, 12, 1500, 12)).toBeCloseTo(750, 6)
  // 500 mg a cada 6 h = 2000 mg/dia -> 500 (mesma dose diária)
  expect(calcularAUC24Prevista(500, 1000, 12, 500, 6)).toBeCloseTo(500, 6)
})

describe('validação das entradas', () => {
  const ok = { dose: DOSE, tau: TAU, tinf: TINF, pico: PICO, t1: T1, vale: VALE, t2: T2 }

  test('entradas do caso de referência são aceitas', () => {
    expect(validarEntradas(ok)).toBeNull()
    expect(validarEntradas({ ...ok, t1: 0 })).toBeNull()
  })

  test.each([
    ['dose zero', { dose: 0 }],
    ['vale negativo', { vale: -1 }],
    ['T1 negativo', { t1: -0.5 }],
    ['T2 vazio', { t2: NaN }]
  ])('%s é recusado', (_, mudanca) => {
    expect(validarEntradas({ ...ok, ...mudanca })).toBe('errorInvalidInput')
  })

  test('pico menor ou igual ao vale é recusado', () => {
    expect(validarEntradas({ ...ok, pico: 13.45 })).toBe('errorPeakTrough')
  })

  test('coletas além do intervalo são recusadas', () => {
    // 1 + 1 + 10,5 = 12,5 > 12
    expect(validarEntradas({ ...ok, t2: 10.5 })).toBe('errorSamplingTimes')
    // 1 + 1 + 10 = 12: no limite, aceito
    expect(validarEntradas({ ...ok, t2: 10 })).toBeNull()
  })

  test('predição: infusão mais longa que o intervalo é recusada', () => {
    expect(validarPredicao({ novaDose: 1000, novoTau: 12, novoTinf: 1 })).toBeNull()
    expect(validarPredicao({ novaDose: 1000, novoTau: 2, novoTinf: 2 })).toBe('errorInvalidInput')
    expect(validarPredicao({ novaDose: 0, novoTau: 12, novoTinf: 1 })).toBe('errorInvalidInput')
  })
})
