// Fórmulas de 1ª ordem (Sawchuk-Zaske) para AUC24 da vancomicina com dois níveis
// no mesmo intervalo, em estado de equilíbrio (Rybak et al., Am J Health Syst Pharm 2020;77:835-864).
//
// Tempos (horas):
//   tinf = duração da infusão
//   t1   = do FIM da infusão até a coleta do pico
//   t2   = da coleta do pico até a coleta do vale
//   tau  = intervalo entre doses
// O vale é coletado no tempo tinf + t1 + t2, contado do início da infusão.

export function calcularKe(pico, vale, t2) {
  return Math.log(pico / vale) / t2
}

// Pico no fim da infusão: volta t1 horas a partir do pico medido.
export function calcularPicoReal(picoMedido, ke, t1) {
  return picoMedido * Math.exp(ke * t1)
}

// Vale no fim do intervalo: avança do momento da coleta do vale até tau.
export function calcularValeReal(valeMedido, ke, tau, tinf, t1, t2) {
  return valeMedido * Math.exp(-ke * (tau - tinf - t1 - t2))
}

export function calcularAUCinf(picoReal, valeReal, tinf) {
  return ((picoReal + valeReal) / 2) * tinf
}

export function calcularAUCelim(picoReal, valeReal, ke) {
  return (picoReal - valeReal) / ke
}

export function calcularAUC24(aucinf, aucelim, tau) {
  return (aucinf + aucelim) * (24 / tau)
}

export function calcularVd(dose, ke, tinf, picoReal, valeReal) {
  return (dose * (1 - Math.exp(-ke * tinf))) / (tinf * ke * (picoReal - valeReal * Math.exp(-ke * tinf)))
}

export function calcularPicoPrevisto(novaDose, cl, ke, novoTinf, novoTau) {
  return (novaDose / (cl * novoTinf)) * (1 - Math.exp(-ke * novoTinf)) / (1 - Math.exp(-ke * novoTau))
}

export function calcularValePrevisto(picoPrevisto, ke, novoTinf, novoTau) {
  return picoPrevisto * Math.exp(-ke * (novoTau - novoTinf))
}

// A AUC24 é proporcional à dose diária (dose x 24 / tau).
export function calcularAUC24Prevista(auc24, dose, tau, novaDose, novoTau) {
  return auc24 * (novaDose / novoTau) / (dose / tau)
}

const positivo = (x) => Number.isFinite(x) && x > 0

// Devolve a chave da mensagem de erro (i18n) ou null se as entradas são possíveis.
export function validarEntradas({ dose, tau, tinf, pico, t1, vale, t2 }) {
  if (![dose, tau, tinf, pico, vale, t2].every(positivo) || !(Number.isFinite(t1) && t1 >= 0)) {
    return 'errorInvalidInput'
  }
  if (pico <= vale) return 'errorPeakTrough'
  if (tinf + t1 + t2 > tau) return 'errorSamplingTimes'
  return null
}

export function validarPredicao({ novaDose, novoTau, novoTinf }) {
  if (![novaDose, novoTau, novoTinf].every(positivo) || novoTinf >= novoTau) return 'errorInvalidInput'
  return null
}
