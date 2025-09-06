// alarms.js - lógica de alarme
import { hourOptions, minuteOptions } from './constants.js';

export function sortAlarms(day, alarms){ alarms[day].sort((a,b)=> a.hour===b.hour ? a.minute-b.minute : a.hour-b.hour); }

export function buildAlarmMenuOptions(alarms, alarmDays){
  const list=['NOVO'];
  alarmDays.forEach(d=>{ alarms[d].forEach(a=>{ list.push(`${d}${String(a.hour).padStart(2,'0')}${String(a.minute).padStart(2,'0')}`); }); });
  return list;
}

export function findAlarmIndex(day, hh, mm, alarms){ return alarms[day].findIndex(a=>a.hour===hh && a.minute===mm); }

export function updateAlarm(editingIndex, day, hour, minute, alarms){
  if (editingIndex!==null && editingIndex>=0) { const a = alarms[day][editingIndex]; a.hour=hour; a.minute=minute; }
  else alarms[day].push({hour,minute});
  sortAlarms(day, alarms);
}

export { hourOptions, minuteOptions }; // reexport para conveniência
