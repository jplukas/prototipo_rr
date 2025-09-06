// constants.js - valores e enumerados compartilhados
export const ROTATE_STEP_DEG = 30;
export const INACTIVITY_MS = 5000;

export const STATES = Object.freeze({
  INITIAL:'initial', MENU:'menu',
  RADIO_MENU:'radio', RADIO_AM:'radio-am', RADIO_FM:'radio-fm',
  ALARM_LIST:'alarm-list', ALARM_DAY:'alarm', ALARM_HOUR:'alarm-hour', ALARM_MINUTE:'alarm-minute', ALARM_ACTION:'alarm-action',
  ALARM_RING:'alarm-ring',
  ADJUST_MENU:'adjust-menu', ADJUST_HOUR:'adjust-hour', ADJUST_MIN:'adjust-min', ADJUST_DAY:'adjust-day', ADJUST_MONTH:'adjust-month', ADJUST_YEAR:'adjust-year'
});

export const menuOptions = ['RADIO','ALARME','AJUSTE'];
export const radioOptions = ['AM','FM','DESLIGAR']; // frequências agora vêm de radioData.js

export const alarmDays = ['SEG','TER','QUA','QUI','SEX','SAB','DOM'];
export const hourOptions = Array.from({length:24}, (_,i)=> 'H'+String(i).padStart(2,'0'));
export const minuteOptions = Array.from({length:60}, (_,i)=> 'M'+String(i).padStart(2,'0'));
export const alarmActionOptions = ['EDITAR','EXCLUIR','VOLTAR'];

export const RADIO_BROWSER_HOSTS = [
  'https://de1.api.radio-browser.info',
  'https://nl1.api.radio-browser.info',
  'https://us1.api.radio-browser.info'
];
