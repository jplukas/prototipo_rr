// main.js - orquestração
import { ROTATE_STEP_DEG, INACTIVITY_MS, STATES, menuOptions, radioOptions, alarmDays, alarmActionOptions, hourOptions, minuteOptions } from './constants.js';
import { amFrequencies, fmFrequencies, loadRadios } from './radioData.js';
import { getCurrentTimeDate, sanitizeTo10, formatStation, daysInMonth } from './time.js';
import { getAlarms, saveAlarms, getManualClockDate, setManualClockDate } from './storage.js';
import { buildAlarmMenuOptions, findAlarmIndex, updateAlarm } from './alarms.js';
import { updateRadioAudio, stopStream, preloadAllStations, setGlobalVolume } from './audio.js';

// ====== Estado ======
let state = STATES.INITIAL;
let ringing=false; let snoozeTimeout=null; let radioWasOnBeforeAlarm=false; let currentRingingAlarm=null;
// Controle de disparo único por minuto
let suppressedMinuteKey=null; let suppressTimeout=null;
let dragOccurred=false, startAngle=null, inactivityTimeoutId=null, timeoutId=null;
let menuIndex=0, radioIndex=0;
let amIndex=0, fmIndex=0;
let alarmListIndex=0, alarmDayIndex=0, alarmHourIndex=0, alarmMinuteIndex=0, alarmActionIndex=0;
let selectedAlarmDay=null, editingAlarmIndex=null, creatingNew=false, tempAlarmHour=null;
let adjustMenuOptions=['DATA','HORA'];
let adjustMenuIndex=0, adjustMinute=0, adjustHour=0, adjustDay=1, adjustMonth=1, adjustYear=new Date().getFullYear();
let volume=5; // 0-10

// Rádio (apenas memória)
let radioOn=false; const radioState={band:null, amIndex:0, fmIndex:0};

// DOM
const ellipse = document.getElementById('dial');
const textWrapper = document.getElementById('time-display');

// ===== Utilidades =====
function modIndex(cur,delta,len){ return (cur+delta+len)%len; }
function scheduleInactivityReturn(){ clearTimeout(inactivityTimeoutId); if(state===STATES.INITIAL) return; inactivityTimeoutId = setTimeout(()=>{ state=STATES.INITIAL; updateDisplay(); }, INACTIVITY_MS); }
function getRadioMenuInitialIndex(){ if(!radioOn || !radioState.band) return radioOptions.indexOf('DESLIGAR'); return radioOptions.indexOf(radioState.band); }
function preloadAdjustFromClock(){ const base = getManualClockDate()||new Date(); adjustMinute=base.getMinutes(); adjustHour=base.getHours(); adjustDay=base.getDate(); adjustMonth=base.getMonth()+1; adjustYear=base.getFullYear(); }

// ===== Render =====
function updateDisplay(){
  switch(state){
    case STATES.INITIAL: textWrapper.textContent = sanitizeTo10(getCurrentTimeDate(getManualClockDate())); break;
    case STATES.MENU: textWrapper.textContent = sanitizeTo10(menuOptions[menuIndex]); break;
    case STATES.RADIO_MENU: textWrapper.textContent = sanitizeTo10(radioOptions[radioIndex]); break;
  case STATES.RADIO_AM: textWrapper.textContent = amFrequencies.length? formatStation('AM', amFrequencies[amIndex]) : sanitizeTo10('CARREGA'); break;
  case STATES.RADIO_FM: textWrapper.textContent = fmFrequencies.length? formatStation('FM', fmFrequencies[fmIndex]) : sanitizeTo10('CARREGA'); break;
  case STATES.ALARM_LIST: textWrapper.textContent = sanitizeTo10(buildAlarmMenuOptions(getAlarms(), alarmDays)[alarmListIndex]); break;
  case STATES.ALARM_RING: textWrapper.textContent = sanitizeTo10(ringingOptions[ringingIndex]); break;
    case STATES.ALARM_DAY: textWrapper.textContent = sanitizeTo10(alarmDays[alarmDayIndex]); break;
    case STATES.ALARM_HOUR: textWrapper.textContent = sanitizeTo10(hourOptions[alarmHourIndex]); break;
    case STATES.ALARM_MINUTE: textWrapper.textContent = sanitizeTo10(minuteOptions[alarmMinuteIndex]); break;
    case STATES.ALARM_ACTION: textWrapper.textContent = sanitizeTo10(alarmActionOptions[alarmActionIndex]); break;
    case STATES.ADJUST_MENU: textWrapper.textContent = sanitizeTo10(adjustMenuOptions[adjustMenuIndex]); break;
    case STATES.ADJUST_MIN: textWrapper.textContent = sanitizeTo10('MIN'+String(adjustMinute).padStart(2,'0')); break;
    case STATES.ADJUST_HOUR: textWrapper.textContent = sanitizeTo10('HORA'+String(adjustHour).padStart(2,'0')); break;
    case STATES.ADJUST_DAY: textWrapper.textContent = sanitizeTo10('DIA'+String(adjustDay).padStart(2,'0')); break;
    case STATES.ADJUST_MONTH: textWrapper.textContent = sanitizeTo10('MES'+String(adjustMonth).padStart(2,'0')); break;
    case STATES.ADJUST_YEAR: textWrapper.textContent = sanitizeTo10('ANO'+String(adjustYear)); break;
  }
}

function showMessage(msg){ textWrapper.textContent = sanitizeTo10(msg); clearTimeout(timeoutId); timeoutId=setTimeout(()=>updateDisplay(),2000); }
function applyVolume(){ setGlobalVolume(volume/10); }

// ===== Alarme fluxos =====
function enterAlarmHour(){ if(!selectedAlarmDay) selectedAlarmDay = alarmDays[alarmDayIndex]; if (editingAlarmIndex!==null){ const alarm = getAlarms()[selectedAlarmDay][editingAlarmIndex]; alarmHourIndex = Math.max(0, hourOptions.indexOf('H'+String(alarm.hour).padStart(2,'0'))); } else alarmHourIndex=0; state=STATES.ALARM_HOUR; updateDisplay(); scheduleInactivityReturn(); }
function enterAlarmMinute(){ const choice = hourOptions[alarmHourIndex]; tempAlarmHour = parseInt(choice.slice(1),10); if (editingAlarmIndex!==null){ const alarm = getAlarms()[selectedAlarmDay][editingAlarmIndex]; if (alarm.hour===tempAlarmHour) alarmMinuteIndex = Math.max(0, minuteOptions.indexOf('M'+String(alarm.minute).padStart(2,'0'))); else alarmMinuteIndex=0; } else alarmMinuteIndex=0; state=STATES.ALARM_MINUTE; updateDisplay(); scheduleInactivityReturn(); }
function saveAlarmMinute(){
  const minuteVal = parseInt(minuteOptions[alarmMinuteIndex].slice(1),10);
  updateAlarm(editingAlarmIndex, selectedAlarmDay, tempAlarmHour, minuteVal, getAlarms());
  saveAlarms();
  // Limpa supressão para permitir novo disparo se editado para o mesmo minuto futuro
  suppressedMinuteKey=null; if(suppressTimeout){ clearTimeout(suppressTimeout); suppressTimeout=null; }
  selectedAlarmDay=null; editingAlarmIndex=null; creatingNew=false; state=STATES.ALARM_LIST; alarmListIndex=0; updateDisplay(); scheduleInactivityReturn();
}

// ===== Rotação =====
const ringingOptions=['DESLIGA','SONECA'];
let ringingIndex=0;

function rotateStep(direction){
  // atualiza rotação visual do knob incrementalmente
  if(typeof rotateStep.angle==='undefined') rotateStep.angle=0;
  rotateStep.angle += direction*ROTATE_STEP_DEG;
  ellipse.classList.add('rotate');
  ellipse.style.transform = `rotate(${rotateStep.angle}deg)`;
  switch(state){
    case STATES.INITIAL: {
      const prev=volume;
      volume = (volume + (direction>0?1:-1));
      if(volume<0) volume=0; if(volume>10) volume=10;
      if(prev!==volume){ showMessage('VOL_____'+String(volume).padStart(2,'0')); applyVolume(); }
      else showMessage('VOL_____'+String(volume).padStart(2,'0'));
      break; }
    case STATES.MENU: menuIndex=modIndex(menuIndex,direction,menuOptions.length); updateDisplay(); scheduleInactivityReturn(); break;
  case STATES.RADIO_MENU: radioIndex=modIndex(radioIndex,direction,radioOptions.length); updateDisplay(); scheduleInactivityReturn(); break;
  case STATES.RADIO_AM: if(amFrequencies.length){ amIndex=modIndex(amIndex,direction,amFrequencies.length); if (radioOn && radioState.band==='AM'){ radioState.amIndex=amIndex; updateRadioAudio(radioOn, radioState.band, amIndex, fmIndex, state); } } updateDisplay(); scheduleInactivityReturn(); break;
  case STATES.RADIO_FM: if(fmFrequencies.length){ fmIndex=modIndex(fmIndex,direction,fmFrequencies.length); if (radioOn && radioState.band==='FM'){ radioState.fmIndex=fmIndex; updateRadioAudio(radioOn, radioState.band, amIndex, fmIndex, state); } } updateDisplay(); scheduleInactivityReturn(); break;
    case STATES.ALARM_LIST: { const len = buildAlarmMenuOptions(getAlarms(), alarmDays).length; alarmListIndex=modIndex(alarmListIndex,direction,len); updateDisplay(); scheduleInactivityReturn(); break; }
    case STATES.ALARM_DAY: alarmDayIndex=modIndex(alarmDayIndex,direction,alarmDays.length); updateDisplay(); scheduleInactivityReturn(); break;
    case STATES.ALARM_HOUR: alarmHourIndex=modIndex(alarmHourIndex,direction,hourOptions.length); updateDisplay(); scheduleInactivityReturn(); break;
    case STATES.ALARM_MINUTE: alarmMinuteIndex=modIndex(alarmMinuteIndex,direction,minuteOptions.length); updateDisplay(); scheduleInactivityReturn(); break;
    case STATES.ALARM_ACTION: alarmActionIndex=modIndex(alarmActionIndex,direction,alarmActionOptions.length); updateDisplay(); scheduleInactivityReturn(); break;
    case STATES.ADJUST_MENU: adjustMenuIndex=modIndex(adjustMenuIndex,direction,adjustMenuOptions.length); updateDisplay(); scheduleInactivityReturn(); break;
    case STATES.ADJUST_MIN: adjustMinute=(adjustMinute+(direction>0?1:-1)+60)%60; updateDisplay(); scheduleInactivityReturn(); break;
    case STATES.ADJUST_HOUR: adjustHour=(adjustHour+(direction>0?1:-1)+24)%24; updateDisplay(); scheduleInactivityReturn(); break;
    case STATES.ADJUST_DAY: { const inc=direction>0?1:-1; adjustDay=((adjustDay-1+inc+31)%31)+1; const dim=daysInMonth(adjustYear, adjustMonth); if (adjustDay>dim) adjustDay=dim; updateDisplay(); scheduleInactivityReturn(); break; }
    case STATES.ADJUST_MONTH: { const inc=direction>0?1:-1; adjustMonth=((adjustMonth-1+inc+12)%12)+1; const dim=daysInMonth(adjustYear, adjustMonth); if (adjustDay>dim) adjustDay=dim; updateDisplay(); scheduleInactivityReturn(); break; }
    case STATES.ADJUST_YEAR: { const inc=direction>0?1:-1; adjustYear+=inc; if(adjustYear<2000) adjustYear=2099; if(adjustYear>2099) adjustYear=2000; const dim=daysInMonth(adjustYear, adjustMonth); if (adjustDay>dim) adjustDay=dim; updateDisplay(); scheduleInactivityReturn(); break; }
  case STATES.ALARM_RING: ringingIndex=modIndex(ringingIndex,direction,ringingOptions.length); updateDisplay(); break;
  }
}

// ===== Click =====
function handleClick(){
  switch(state){
    case STATES.INITIAL: state=STATES.MENU; menuIndex=0; updateDisplay(); scheduleInactivityReturn(); break;
    case STATES.MENU: { const sel=menuOptions[menuIndex]; if(sel==='RADIO'){ state=STATES.RADIO_MENU; radioIndex=getRadioMenuInitialIndex(); } else if (sel==='ALARME'){ state=STATES.ALARM_LIST; alarmListIndex=0; } else if (sel==='AJUSTE'){ preloadAdjustFromClock(); state=STATES.ADJUST_MENU; adjustMenuIndex=0; } updateDisplay(); scheduleInactivityReturn(); break; }
    case STATES.RADIO_MENU: { const sel=radioOptions[radioIndex];
      if(sel==='DESLIGAR'){
        radioOn=false; radioState.band=null; stopStream(); updateRadioAudio(radioOn, null, amIndex, fmIndex, state); state=STATES.INITIAL; updateDisplay(); break;
      } else if(sel==='AM'){
        state=STATES.RADIO_AM;
        // restaurar índice prévio se já estava em AM
        if(radioState.band==='AM') amIndex=radioState.amIndex;
        // sintoniza imediatamente se houver dados
        if(amFrequencies.length){ radioOn=true; radioState.band='AM'; radioState.amIndex=amIndex; updateRadioAudio(radioOn,'AM',amIndex,fmIndex,state); }
      } else if(sel==='FM'){
        state=STATES.RADIO_FM;
        if(radioState.band==='FM') fmIndex=radioState.fmIndex;
        if(fmFrequencies.length){ radioOn=true; radioState.band='FM'; radioState.fmIndex=fmIndex; updateRadioAudio(radioOn,'FM',amIndex,fmIndex,state); }
      }
      updateDisplay(); scheduleInactivityReturn(); break; }
  case STATES.RADIO_AM: state=STATES.INITIAL; updateDisplay(); break;
  case STATES.RADIO_FM: state=STATES.INITIAL; updateDisplay(); break;
    case STATES.ALARM_LIST: { const opts=buildAlarmMenuOptions(getAlarms(), alarmDays); const choice=opts[alarmListIndex]; if(choice==='NOVO'){ selectedAlarmDay=null; editingAlarmIndex=null; creatingNew=true; state=STATES.ALARM_DAY; alarmDayIndex=0; updateDisplay(); scheduleInactivityReturn(); } else { selectedAlarmDay=choice.slice(0,3); const hh=parseInt(choice.slice(3,5),10); const mm=parseInt(choice.slice(5,7),10); editingAlarmIndex=findAlarmIndex(selectedAlarmDay, hh, mm, getAlarms()); state=STATES.ALARM_ACTION; alarmActionIndex=0; updateDisplay(); scheduleInactivityReturn(); } break; }
    case STATES.ALARM_ACTION: { const action=alarmActionOptions[alarmActionIndex]; if(action==='EDITAR'){ creatingNew=false; enterAlarmHour(); } else if(action==='EXCLUIR'){ if(editingAlarmIndex!==null) getAlarms()[selectedAlarmDay].splice(editingAlarmIndex,1); saveAlarms(); selectedAlarmDay=null; editingAlarmIndex=null; creatingNew=false; state=STATES.ALARM_LIST; alarmListIndex=0; updateDisplay(); scheduleInactivityReturn(); } else if(action==='VOLTAR'){ selectedAlarmDay=null; editingAlarmIndex=null; creatingNew=false; state=STATES.ALARM_LIST; updateDisplay(); scheduleInactivityReturn(); } break; }
    case STATES.ALARM_DAY: enterAlarmHour(); break;
    case STATES.ALARM_HOUR: enterAlarmMinute(); break;
    case STATES.ALARM_MINUTE: saveAlarmMinute(); break;
    case STATES.ADJUST_MENU: { const opt=adjustMenuOptions[adjustMenuIndex]; preloadAdjustFromClock(); if(opt==='DATA') state=STATES.ADJUST_DAY; else if(opt==='HORA') state=STATES.ADJUST_MIN; updateDisplay(); scheduleInactivityReturn(); break; }
    case STATES.ADJUST_MIN: state=STATES.ADJUST_HOUR; updateDisplay(); scheduleInactivityReturn(); break;
    case STATES.ADJUST_HOUR: { const base = getManualClockDate()||new Date(); base.setHours(adjustHour); base.setMinutes(adjustMinute); base.setSeconds(0); setManualClockDate(base); state=STATES.INITIAL; updateDisplay(); break; }
    case STATES.ADJUST_DAY: state=STATES.ADJUST_MONTH; updateDisplay(); scheduleInactivityReturn(); break;
    case STATES.ADJUST_MONTH: state=STATES.ADJUST_YEAR; updateDisplay(); scheduleInactivityReturn(); break;
    case STATES.ADJUST_YEAR: { const base = getManualClockDate()||new Date(); base.setFullYear(adjustYear); base.setMonth(adjustMonth-1); base.setDate(adjustDay); setManualClockDate(base); state=STATES.INITIAL; updateDisplay(); break; }
    case STATES.ALARM_RING: {
      const choice = ringingOptions[ringingIndex];
      stopAlarmSound();
      if(choice==='SONECA') scheduleSnooze();
      else clearSnooze();
      if(radioWasOnBeforeAlarm){ radioOn=true; updateRadioAudio(true, radioState.band, amIndex, fmIndex, state); }
      state=STATES.INITIAL; updateDisplay(); break; }
  }
}

// ===== Rotação gestual =====
function getAngle(cx,cy,ex,ey){ return Math.atan2(ey-cy, ex-cx)*180/Math.PI; }
function startRotate(e){
  e.preventDefault(); const rect = ellipse.getBoundingClientRect(); const cx=rect.left+rect.width/2; const cy=rect.top+rect.height/2; const clientX = e.touches?e.touches[0].clientX:e.clientX; const clientY = e.touches?e.touches[0].clientY:e.clientY; startAngle=getAngle(cx,cy,clientX,clientY); dragOccurred=false;
  function onMove(ev){ const mx=ev.touches?ev.touches[0].clientX:ev.clientX; const my=ev.touches?ev.touches[0].clientY:ev.clientY; let diff=getAngle(cx,cy,mx,my)-startAngle; if(diff>180) diff-=360; if(diff<-180) diff+=360; if(Math.abs(diff)>=ROTATE_STEP_DEG){ const steps=Math.trunc(Math.abs(diff)/ROTATE_STEP_DEG); const dir=diff>0?1:-1; for(let i=0;i<steps;i++) rotateStep(dir); if(steps>0){ dragOccurred=true; if(state!==STATES.INITIAL) scheduleInactivityReturn(); } startAngle+=dir*ROTATE_STEP_DEG*steps; if(startAngle>180) startAngle-=360; if(startAngle<-180) startAngle+=360; } }
  function onUp(){ document.removeEventListener('mousemove',onMove); document.removeEventListener('mouseup',onUp); document.removeEventListener('touchmove',onMove); document.removeEventListener('touchend',onUp); if(!dragOccurred) handleClick(); }
  document.addEventListener('mousemove',onMove); document.addEventListener('mouseup',onUp); document.addEventListener('touchmove',onMove); document.addEventListener('touchend',onUp);
}

// ===== Init =====
ellipse.addEventListener('mousedown', startRotate);
ellipse.addEventListener('touchstart', startRotate);
updateDisplay();
// Carrega estações de rádio
loadRadios().then(()=>{ preloadAllStations(); if(state===STATES.RADIO_AM || state===STATES.RADIO_FM) updateDisplay(); });
setInterval(()=>{ if(state===STATES.INITIAL) updateDisplay(); }, 10000);
setInterval(()=>{ const mc=getManualClockDate(); if(mc){ setManualClockDate(new Date(mc.getTime()+60000)); if(state===STATES.INITIAL) updateDisplay(); } },60000);

// ===== Teclado =====
document.addEventListener('keydown', (e)=>{
  if (e.key === 'ArrowUp') { e.preventDefault(); handleClick(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); rotateStep(-1); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); rotateStep(1); }
});

// ===== Alarme: disparo =====
function getNowDate(){ return getManualClockDate()||new Date(); }
function checkAlarms(){
  if (ringing || state===STATES.ALARM_RING) return;
  const now = getNowDate();
  const dayIdx = now.getDay(); // 0=Domingo
  const mapDay = ['DOM','SEG','TER','QUA','QUI','SEX','SAB'];
  const dayKey = mapDay[dayIdx];
  const hh = now.getHours();
  const mm = now.getMinutes();
  const minuteKey = dayKey+hh+':'+mm;
  if (suppressedMinuteKey === minuteKey) return; // já disparou/desarmou neste minuto
  const alarms = getAlarms();
  const list = alarms[dayKey];
  if(!list) return;
  const match = list.find(a=> a.hour===hh && a.minute===mm);
  if(match){ startAlarm(match); }
}
function startAlarm(alarmObj){
  ringing=true; currentRingingAlarm=alarmObj; ringingIndex=0;
  radioWasOnBeforeAlarm = radioOn; // memoriza
  if(radioOn){ radioOn=false; stopStream(); }
  startAlarmSound();
  state=STATES.ALARM_RING; updateDisplay();
  // marca minuto e agenda limpeza
  const now = getNowDate();
  const mapDay = ['DOM','SEG','TER','QUA','QUI','SEX','SAB'];
  const dayKey = mapDay[now.getDay()];
  const key = dayKey+now.getHours()+':'+now.getMinutes();
  suppressedMinuteKey = key;
  if(suppressTimeout){ clearTimeout(suppressTimeout); }
  suppressTimeout = setTimeout(()=>{ suppressedMinuteKey=null; suppressTimeout=null; }, 60000);
}
function scheduleSnooze(){
  clearSnooze();
  snoozeTimeout=setTimeout(()=>{ startAlarm(currentRingingAlarm||{hour:0,minute:0}); }, 600000);
}
function clearSnooze(){ if(snoozeTimeout){ clearTimeout(snoozeTimeout); snoozeTimeout=null; } }

// Som de alarme simples usando Web Audio beep intermitente
let alarmInterval=null; let alarmOsc=null; let alarmGain=null; let alarmCtx=null;
function startAlarmSound(){
  if(alarmInterval) return;
  alarmCtx = new (window.AudioContext||window.webkitAudioContext)();
  alarmOsc = alarmCtx.createOscillator(); alarmGain = alarmCtx.createGain();
  alarmOsc.type='square'; alarmOsc.frequency.value=880; alarmGain.gain.value=0.0;
  alarmOsc.connect(alarmGain).connect(alarmCtx.destination); alarmOsc.start();
  let on=false;
  alarmInterval=setInterval(()=>{
    on=!on; alarmGain.gain.setTargetAtTime(on?0.25:0.0, alarmCtx.currentTime, 0.01);
  },500);
}
function stopAlarmSound(){
  ringing=false;
  if(alarmInterval){ clearInterval(alarmInterval); alarmInterval=null; }
  try {
    if(alarmGain && alarmCtx){
      try { alarmGain.gain.cancelScheduledValues(alarmCtx.currentTime); } catch(e){}
      alarmGain.gain.value=0;
    }
    if(alarmOsc){ alarmOsc.stop(); }
  } catch(e){}
  alarmOsc=null; alarmGain=null;
  if(alarmCtx){ try{ alarmCtx.close(); }catch(e){} }
  alarmCtx=null;
}

setInterval(checkAlarms, 1000); // checa a cada 1s para economizar
