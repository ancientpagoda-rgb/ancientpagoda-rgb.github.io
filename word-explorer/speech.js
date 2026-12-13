/* Shared speech playback for Word Explorer modules.
   Loaded as a classic script; exposes window.WordExplorerSpeech. */
(function(){
let espeakEnginePromise=null;
let espeakAudioContext=null;
let espeakSource=null;
async function getEspeakEngine(){
 if(!espeakEnginePromise){
  espeakEnginePromise=(async()=>{
   const {createEspeak,toFloat32}=await import("https://esm.sh/@spelling-creator/spellophone@0.2.1/browser");
   const engine=await createEspeak({cdn:"jsdelivr"});
   return {engine,toFloat32};
  })().catch(error=>{espeakEnginePromise=null;throw error});
 }
 return espeakEnginePromise;
}
async function speakWithEspeak(text,voice="he"){
 const AudioCtx=window.AudioContext||window.webkitAudioContext;
 if(!AudioCtx)throw Error("Web Audio is not supported in this browser.");
 if(!espeakAudioContext)espeakAudioContext=new AudioCtx();
 if(espeakAudioContext.state==="suspended")await espeakAudioContext.resume();
 if(espeakSource){try{espeakSource.stop()}catch{}espeakSource=null}
 const {engine,toFloat32}=await getEspeakEngine();
 await engine.loadVoice(voice);
 engine.setVoice(voice);
 const result=engine.synthesize(text,{rate:145});
 const buffer=espeakAudioContext.createBuffer(1,result.samples.length,result.sampleRate);
 buffer.copyToChannel(toFloat32(result.samples),0);
 const source=espeakAudioContext.createBufferSource();
 source.buffer=buffer;
 source.connect(espeakAudioContext.destination);
 espeakSource=source;
 source.onended=()=>{if(espeakSource===source)espeakSource=null};
 if(espeakAudioContext.state==="suspended")await espeakAudioContext.resume();
 source.start();
}
async function speak(text,lang){
 if(lang.code==="he"){
  try{await speakWithEspeak(text)}
  catch(error){console.error("Hebrew eSpeak NG playback failed:",error);alert("Hebrew speech could not be loaded. Check your internet connection and try again. "+(error.message||""))}
  return;
 }
 if(!("speechSynthesis" in window)){alert("Speech playback is not supported by this browser.");return}
 const synth=window.speechSynthesis;
 synth.cancel();
 let voices=synth.getVoices();
 if(!voices.length){
  await new Promise(resolve=>{
   let finished=false;
   const done=()=>{if(finished)return;finished=true;synth.removeEventListener("voiceschanged",done);resolve()};
   synth.addEventListener("voiceschanged",done);
   setTimeout(done,1500);
  });
  voices=synth.getVoices();
 }
 const locale=lang.speech.toLowerCase();
 const base=locale.split("-")[0];
 let candidates=voices.filter(v=>v.lang.toLowerCase()===locale);
 if(!candidates.length&&lang.code==="ar"){
  candidates=voices.filter(v=>v.lang.toLowerCase()==="ar"||v.lang.toLowerCase().startsWith("ar-"));
 }
 if(!candidates.length&&lang.code!=="zh-CN"){
  candidates=voices.filter(v=>v.lang.toLowerCase()===base);
 }
 if(lang.code==="zh-CN"&&!candidates.length){
  candidates=voices.filter(v=>["zh","zh-hans","zh-cn","cmn"].includes(v.lang.toLowerCase()));
 }
 const espeakFallbacks={"zh-CN":"cmn",ar:"ar",hi:"hi",es:"es",el:"el",ru:"ru",ja:"ja",ko:"ko",en:"en"};
 if(!candidates.length&&espeakFallbacks[lang.code]){
  try{await speakWithEspeak(text,espeakFallbacks[lang.code])}
  catch(error){
   console.error(lang.name+" eSpeak NG playback failed:",error);
   alert(lang.region+" speech could not be loaded. Check your internet connection and try again. "+(error.message||""));
  }
  return;
 }
 if(!candidates.length){
  const available=voices.length?voices.map(v=>v.lang).filter(Boolean):[];
  const detail=available.length?" Browser voices detected: "+[...new Set(available)].join(", "):" Firefox has not exposed any system speech voices.";
  alert("No compatible "+lang.region+" voice is available to this page."+detail+" Playback was stopped to avoid incorrect pronunciation.");
  return;
 }
 const u=new SpeechSynthesisUtterance(text);
 u.lang=lang.speech;
 u.rate=lang.code==="zh-CN"?0.82:0.88;
 u.voice=candidates.find(v=>v.localService)||candidates[0];
 synth.speak(u);
}
window.WordExplorerSpeech={speak,speakWithEspeak,getEspeakEngine};
})();
