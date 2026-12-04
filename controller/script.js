import { translations } from './i18n.js'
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
} from './formulas.js'

function getCurrentLang() {
  return localStorage.getItem('lang') || 'pt-BR'
}

const FALLBACK = {
  errorCalcFirst: 'Error: Please calculate AUC24 first.',
  errorInvalidInput: 'Error: all values must be positive numbers (T1 may be zero).',
  errorPeakTrough: 'Error: the measured peak must be higher than the measured trough.',
  errorSamplingTimes: 'Error: Tinf + T1 + T2 cannot exceed the dosing interval (Tau).'
}

function mensagem(chave) {
  return translations[getCurrentLang()]?.[chave] || FALLBACK[chave]
}

let calculationData = {
  ke: null,
  truePeak: null,
  trueTrough: null,
  vd: null,
  cl: null,
  dose: null,
  tau: null,
  tinf: null,
  auc24: null
}

function lerNumero(id) {
  return parseFloat(document.getElementById(id).value)
}

function mostrarAviso(texto) {
  const warning = document.getElementById('warning')
  warning.innerText = texto
  warning.style.display = texto ? 'block' : 'none'
}

export function calculate() {
  const dose = lerNumero('dose')
  const tau = lerNumero('tau')
  const tinf = lerNumero('tinf')
  const peak = lerNumero('peak')
  const t1 = lerNumero('t1')
  const trough = lerNumero('trough')
  const t2 = lerNumero('t2')

  const erro = validarEntradas({ dose, tau, tinf, pico: peak, t1, vale: trough, t2 })
  if (erro) {
    calculationData.auc24 = null
    document.getElementById('auc24').innerText = ''
    mostrarAviso(mensagem(erro))
    return
  }

  const ke = calcularKe(peak, trough, t2)
  const truePeak = calcularPicoReal(peak, ke, t1)
  const trueTrough = calcularValeReal(trough, ke, tau, tinf, t1, t2)
  const auc24 = calcularAUC24(calcularAUCinf(truePeak, trueTrough, tinf), calcularAUCelim(truePeak, trueTrough, ke), tau)
  const vd = calcularVd(dose, ke, tinf, truePeak, trueTrough)
  calculationData = { ke, truePeak, trueTrough, vd, cl: vd * ke, dose, tau, tinf, auc24 }

  document.getElementById('auc24').innerText = 'AUC 24 = ' + auc24.toFixed(0) + ' μg/mL x h'
  if (auc24 < 400 || auc24 > 600) {
    const daily = dose * 24 / tau
    const idealDose400 = Math.round(400 * daily / auc24)
    const idealDose600 = Math.round(600 * daily / auc24)
    const warnTemplate = translations[getCurrentLang()].warningOutOfRange || 'Warning: this value is outside the 400-600 target range.\nYou are currently administering {current} mg per day.\nConsider adjusting the daily dose to {low} to {high} mg per day.'
    mostrarAviso(warnTemplate.replace('{current}', daily.toFixed(0)).replace('{low}', idealDose400).replace('{high}', idealDose600))
  } else {
    mostrarAviso('')
  }
}

export function predict() {
  const novaDose = lerNumero('newDose')
  const novoTau = lerNumero('newTau')
  const novoTinf = lerNumero('newTinf')
  if (!calculationData.auc24) {
    alert(mensagem('errorCalcFirst'))
    return
  }
  const erro = validarPredicao({ novaDose, novoTau, novoTinf })
  if (erro) {
    alert(mensagem(erro))
    return
  }
  const { ke, cl, dose, tau, auc24 } = calculationData
  const predictedPeak = calcularPicoPrevisto(novaDose, cl, ke, novoTinf, novoTau)
  const predictedTrough = calcularValePrevisto(predictedPeak, ke, novoTinf, novoTau)
  const predictedAUC24 = calcularAUC24Prevista(auc24, dose, tau, novaDose, novoTau)
  document.getElementById('predictedAUC24').innerText = 'Predicted AUC 24 = ' + predictedAUC24.toFixed(0) + ' μg/mL x h'
  document.getElementById('predictedPeak').innerText = 'Predicted Peak = ' + predictedPeak.toFixed(1) + ' μg/mL'
  document.getElementById('predictedTrough').innerText = 'Predicted Trough = ' + predictedTrough.toFixed(1) + ' μg/mL'
}

export function updateT2Difference() {
  const peakTimeValue = document.getElementById('peakTime').value
  const troughTimeValue = document.getElementById('troughTime').value
  if (!peakTimeValue || !troughTimeValue) {
    return
  }
  const diffHours = (new Date(troughTimeValue) - new Date(peakTimeValue)) / (1000 * 60 * 60)
  document.getElementById('t2').value = diffHours.toFixed(2)
}

window.calculate = calculate
window.predict = predict
window.updateT2Difference = updateT2Difference
