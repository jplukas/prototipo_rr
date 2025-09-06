// time.js - funções de tempo e formatação
import { STATES } from './constants.js';

export function getCurrentTimeDate(manualClockDate){
  const now = manualClockDate ? manualClockDate : new Date();
  const h = String(now.getHours()).padStart(2,'0');
  const m = String(now.getMinutes()).padStart(2,'0');
  const d = String(now.getDate()).padStart(2,'0');
  const mo = String(now.getMonth()+1).padStart(2,'0');
  return `${h}${m}__${d}${mo}`; // 10 chars
}

export function sanitizeTo10(raw){
  let s = (raw||'').toUpperCase().replace(/\+/g,'UP').replace(/-/g,'');
  s = s.replace(/[^A-Z0-9_]/g,'');
  if (s.length > 10) return s.slice(0,10);
  if (s.length === 10) return s;
  const pad = 10 - s.length;
  const left = Math.floor(pad/2);
  return '_'.repeat(left) + s + '_'.repeat(pad-left);
}

export function formatStation(band,val){
  if (band==='AM') return sanitizeTo10(`AM${val}KHZ`);
  if (band==='FM') return sanitizeTo10(`FM${String(val).replace('.','')}MHZ`);
  return sanitizeTo10(String(val));
}

export function daysInMonth(year, month){
  return new Date(year, month, 0).getDate();
}
