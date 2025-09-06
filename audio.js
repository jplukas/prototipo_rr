// audio.js - simulação e streaming (agora usando radios.json)
import { RADIO_BROWSER_HOSTS } from './constants.js'; // mantido caso seja útil futuramente
import { amFrequencies, fmFrequencies, getStation } from './radioData.js';

let audioCtx=null, noiseSource=null, noiseGain=null, toneOsc=null, toneGain=null, bandpass=null;
// Players pré-carregados por banda
const playersAM=[]; // índice segue amFrequencies
const playersFM=[]; // índice segue fmFrequencies
let activePlayer=null; // Audio atualmente em reprodução
let globalVolume=0.5; // 0.0 - 1.0 derivado de escala 0-10
// Favoritos arbitrários (pode ajustar conforme lista)
const favStationsAM = new Set([620,740,840]);
const favStationsFM = new Set([89.0,89.7,100.1,101.7,106.3]);

function ensureAudio(){
  if (!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)();
  if (!noiseSource){
    const bufferSize = 2*audioCtx.sampleRate;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i=0;i<bufferSize;i++) data[i] = (Math.random()*2-1)*0.35;
    noiseSource = audioCtx.createBufferSource(); noiseSource.buffer=buffer; noiseSource.loop=true;
    noiseGain = audioCtx.createGain(); noiseGain.gain.value=0.15;
    bandpass = audioCtx.createBiquadFilter(); bandpass.type='bandpass'; bandpass.frequency.value=1000; bandpass.Q.value=0.8;
    toneOsc = audioCtx.createOscillator(); toneOsc.type='sine'; toneOsc.frequency.value=440;
    toneGain = audioCtx.createGain(); toneGain.gain.value=0.0;
    noiseSource.connect(bandpass).connect(noiseGain).connect(audioCtx.destination);
    toneOsc.connect(toneGain).connect(audioCtx.destination);
    noiseSource.start(); toneOsc.start();
  }
}

function ensurePlayerFor(band,index){
  const list = band==='AM'?playersAM:playersFM;
  if(list[index]) return list[index];
  const st = getStation(band,index);
  if(!st || !st.url) return null;
  const a = new Audio();
  a.crossOrigin='anonymous';
  a.preload='auto';
  a.src = st.url;
  try { a.load(); } catch(e){}
  list[index]=a;
  return a;
}

export function stopStream(){ if(activePlayer){ try{ activePlayer.pause(); }catch(e){} } }

function startOrPlayPreloaded(band,index){
  const st = getStation(band,index);
  if(!st || !st.url) return;
  const player = ensurePlayerFor(band,index);
  if(!player) return;
  if(activePlayer && activePlayer!==player){ try{ activePlayer.pause(); }catch(e){} }
  activePlayer = player;
  player.volume=1.0;
  player.volume = globalVolume;
  player.play().catch(()=>{});
  if (noiseGain) noiseGain.gain.value = 0.02;
  if (toneGain) toneGain.gain.value = 0.0;
}

export function updateRadioAudio(radioOn, band, amIndex, fmIndex, currentState){
  if (!radioOn){ if(noiseGain) noiseGain.gain.value=0; if(toneGain) toneGain.gain.value=0; stopStream(); return; }
  ensureAudio();
  const isAM = band==='AM' || currentState==='radio-am';
  const freqList = isAM ? amFrequencies : fmFrequencies;
  if (!freqList.length) return; // ainda não carregado
  const freq = isAM ? amFrequencies[amIndex] : fmFrequencies[fmIndex];
  const station = getStation(isAM?'AM':'FM', isAM?amIndex:fmIndex);
  if (bandpass){ bandpass.frequency.value = isAM?1000:4000; bandpass.Q.value = isAM?0.6:1.2; }
  const isFav = isAM ? favStationsAM.has(freq) : favStationsFM.has(freq);
  if (noiseGain) noiseGain.gain.value = isFav?0.05:0.12;
  if (toneGain) toneGain.gain.value = isFav?0.06:0.0;
  if (toneOsc){ const base = isAM?180:280; const hash = Math.abs(Math.sin(freq))*200; toneOsc.frequency.setTargetAtTime(base+(hash%250), (audioCtx||{currentTime:0}).currentTime||0, 0.05); }
  if (station && station.url){ startOrPlayPreloaded(isAM?'AM':'FM', isAM?amIndex:fmIndex); } else { stopStream(); }
}

export function setGlobalVolume(level01){
  globalVolume = level01;
  if(activePlayer){ try{ activePlayer.volume = globalVolume; }catch(e){} }
  if(noiseGain){ noiseGain.gain.value *= globalVolume; }
  if(toneGain){ toneGain.gain.value *= globalVolume; }
}

// Pré-carrega todos os players (chamar após loadRadios)
let preloaded=false;
export function preloadAllStations(){
  if(preloaded) return;
  preloaded=true;
  // AM
  for(let i=0;i<amFrequencies.length;i++) ensurePlayerFor('AM',i);
  // FM
  for(let i=0;i<fmFrequencies.length;i++) ensurePlayerFor('FM',i);
}
