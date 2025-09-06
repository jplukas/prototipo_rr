// radioData.js - carregamento dinâmico de estações a partir de radios.json
// Estrutura esperada do JSON: { "FM": [ { nome, frequencia, url } ], "AM": [ ... ] }

export let amStations = [];
export let fmStations = [];
export let amFrequencies = [];
export let fmFrequencies = [];

let loadPromise = null;

export function loadRadios(){
  if (loadPromise) return loadPromise;
  loadPromise = fetch('radios.json')
    .then(r=>{ if(!r.ok) throw new Error('http '+r.status); return r.json(); })
    .then(data=>{
      const norm = (arr)=> Array.isArray(arr)? arr.filter(s=> s && typeof s.frequencia==='number').map(s=> ({
        nome: (s.nome||'').trim(),
        frequencia: s.frequencia,
        url: s.url||null
      })) : [];
      fmStations = norm(data.FM).sort((a,b)=> a.frequencia-b.frequencia);
      amStations = norm(data.AM).sort((a,b)=> a.frequencia-b.frequencia);
      fmFrequencies = fmStations.map(s=> s.frequencia);
      amFrequencies = amStations.map(s=> s.frequencia);
      return {amStations,fmStations};
    })
    .catch(()=>{ /* silencioso; mantém arrays vazios */ return {amStations,fmStations}; });
  return loadPromise;
}

export function getStation(band, index){
  if (band==='AM') return amStations[index];
  if (band==='FM') return fmStations[index];
  return null;
}

export function isLoaded(){ return amFrequencies.length>0 || fmFrequencies.length>0; }
