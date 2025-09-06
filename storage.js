// storage.js - persistência (exceto rádio que agora é volátil)
import { alarmDays } from './constants.js';

// Alarmes
const alarms = alarmDays.reduce((acc,d)=>{acc[d]=[];return acc;},{});
export function loadAlarms(){
  try { const raw = localStorage.getItem('alarms'); if(!raw) return; const parsed = JSON.parse(raw); if(parsed && typeof parsed==='object'){ alarmDays.forEach(d=>{ if(Array.isArray(parsed[d])){ alarms[d] = parsed[d].filter(a=>a && typeof a.hour==='number' && typeof a.minute==='number').map(a=>({hour: clamp(a.hour,0,23), minute: clamp(a.minute,0,59)})); } }); } } catch(e){}
}
export function saveAlarms(){ try { localStorage.setItem('alarms', JSON.stringify(alarms)); } catch(e){} }
export function getAlarms(){ return alarms; }

// Relógio manual
let manualClockDate = null;
export function loadManualClock(){ try { const v = localStorage.getItem('manualClockDate'); if (v){ const dt = new Date(v); if(!isNaN(dt.getTime())) manualClockDate = dt; } } catch(e){} }
export function saveManualClock(){ try { if (manualClockDate) localStorage.setItem('manualClockDate', manualClockDate.toISOString()); else localStorage.removeItem('manualClockDate'); } catch(e){} }
export function getManualClockDate(){ return manualClockDate; }
export function setManualClockDate(d){ manualClockDate = d; saveManualClock(); }

// Streams FM
let fmStreamMap = {};
export function loadFmStreams(){ try { const raw = localStorage.getItem('fmStreamMap'); if(raw){ const o = JSON.parse(raw); if(o && typeof o==='object') fmStreamMap = o; } } catch(e){} }
export function saveFmStreams(){ try { localStorage.setItem('fmStreamMap', JSON.stringify(fmStreamMap)); } catch(e){} }
export function getFmStreamUrl(freq){ return fmStreamMap[freq]; }
export function setFmStreamUrl(freq,url){ if (url) fmStreamMap[freq]=url; else delete fmStreamMap[freq]; saveFmStreams(); }
export function getFmStreamMap(){ return fmStreamMap; }

function clamp(v,min,max){ return v<min?min: v>max?max:v; }

// Inicialização
loadAlarms();
loadManualClock();
loadFmStreams();
