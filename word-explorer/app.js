const LANGS=[
{code:"zh-CN",name:"Chinese",region:"Mandarin · Simplified",speech:"zh-CN",dir:"ltr"},
{code:"hi",name:"Hindi",region:"India",speech:"hi-IN",dir:"ltr"},
{code:"es",name:"Spanish",region:"General",speech:"es-ES",dir:"ltr"},
{code:"ar",name:"Arabic",region:"Modern Standard",speech:"ar",dir:"rtl"},
{code:"he",name:"Hebrew",region:"Modern Israeli",speech:"he-IL",dir:"rtl"}
];
const $=s=>document.querySelector(s),KEY="word-explorer-saved-v1";
let current=null,saved=loadSaved(),dictionaryEntries=[];
function loadSaved(){try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch{return[]}}
function saveSaved(){localStorage.setItem(KEY,JSON.stringify(saved));renderSaved()}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function uniq(a){return [...new Set(a.map(x=>String(x||"").trim()).filter(Boolean))]}
function busy(v){$("#search-button").disabled=v;$("#search-button").textContent=v?"Looking…":"Explore ↗";$("#loading").hidden=!v;if(v){$("#empty-state").hidden=true;$("#result").hidden=true;$("#error").hidden=true}}
let dictionaryPromise=null;
async function loadDictionary(){
  if(!dictionaryPromise) dictionaryPromise=(async()=>{
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),20000);
    try{
      const url=new URL("data/ste-dictionary.json?v=20261212c",document.baseURI);
      const response=await fetch(url,{cache:"no-store",signal:controller.signal});
      if(!response.ok)throw Error("Dictionary request failed (HTTP "+response.status+") at "+url.pathname+".");
      const contentType=response.headers.get("content-type")||"";
      const body=await response.text();
      let data;
      try{data=JSON.parse(body)}catch{throw Error("The dictionary URL returned non-JSON content ("+(contentType||"unknown content type")+"). Check that data/ste-dictionary.json is deployed beside index.html.");}
      if(!Array.isArray(data.entries)||!data.entries.length)throw Error("The dictionary file has no word entries.");
      const el=$("#dictionary-status");
      if(el)el.textContent=data.uniqueHeadwordCount+" headwords · "+data.approvedFormCount+" approved forms · "+data.translatedHeadwords+" draft translations";
      return data;
    }catch(error){
      const message=error.name==="AbortError"?"The dictionary request timed out after 20 seconds.":"Dictionary load failed: "+(error.message||"unknown error");
      const el=$("#dictionary-status");
      if(el)el.textContent=message;
      throw error;
    }finally{clearTimeout(timeout)}
  })().catch(error=>{dictionaryPromise=null;throw error});
  return dictionaryPromise.then(data=>{dictionaryEntries=data.entries;renderWordList(data.entries);return data;});
}
let activeLetter="all";
let browseView="table";
let tableSort={key:"word",direction:1};
function renderWordList(entries){
 const sorted=[...entries].sort((a,b)=>a.word.localeCompare(b.word));
 const letters=[...new Set(sorted.map(x=>x.word[0].toUpperCase()))].sort();
 $("#browse-count").textContent=sorted.length+" headwords · "+sorted.filter(x=>x.translationStatus!=="pending").length+" translated";
 $("#letter-filters").innerHTML=['all',...letters].map(l=>'<button class="letter-filter'+(activeLetter===l?' active':'')+'" data-letter="'+l+'">'+(l==="all"?"All":esc(l))+'</button>').join("");
 filterWordList(sorted);
}
function filterWordList(entries){
 const q=($("#browse-filter")?.value||"").trim().toLowerCase();
 const coverage=$("#coverage-filter")?.value||"all";
 const filtered=entries.filter(x=>{
  const text=[x.word,x.pos,x.definition,...Object.values(x.translations||{}).flatMap(t=>[t.text,t.roman])].join(" ").toLowerCase();
  const covered=coverage==="all"||(coverage==="pending"?x.translationStatus==="pending":x.translationStatus!=="pending");
  return covered&&(activeLetter==="all"||x.word[0].toUpperCase()===activeLetter)&&(!q||text.includes(q));
 });
 $("#word-list").innerHTML=filtered.length?filtered.map(x=>'<button class="word-list-item" data-open="'+esc(x.word)+'"><span>'+esc(x.word)+'</span><small>'+esc(x.pos)+' · '+esc(x.definition)+'</small></button>').join(""):'<p class="muted">No matching approved words in the current dataset.</p>';
 renderTranslationTable(filtered);
 $("#word-list").hidden=browseView!=="list";
 $("#translation-table-wrap").hidden=browseView!=="table";
}
function renderTranslationTable(entries){
 const keys=["zh-CN","hi","es","ar","he"];
 const labels={"zh-CN":"Mandarin","hi":"Hindi","es":"Spanish","ar":"Arabic","he":"Hebrew"};
 const sorted=[...entries].sort((x,y)=>{
  const a=tableSort.key==="word"?x.word:tableSort.key==="definition"?x.definition:tableSort.key==="pos"?x.pos:(x.translations?.[tableSort.key]?.text||"");
  const b=tableSort.key==="word"?y.word:tableSort.key==="definition"?y.definition:tableSort.key==="pos"?y.pos:(y.translations?.[tableSort.key]?.text||"");
  return String(a||"").localeCompare(String(b||""),undefined,{sensitivity:"base"})*tableSort.direction;
 });
 const arrow=key=>tableSort.key===key?(tableSort.direction===1?" ↑":" ↓"):"";
 $("#translation-table thead").innerHTML="<tr>"+[['word','English'],['pos','Part of speech'],['definition','STE definition'],...keys.map(k=>[k,labels[k]])].map(([key,label])=>'<th><button type="button" class="table-sort" data-sort="'+key+'">'+label+arrow(key)+'</button></th>').join("")+"</tr>";
 $("#translation-table tbody").innerHTML=sorted.length?sorted.map(entry=>{
  const cells=keys.map(k=>{
   const t=entry.translations?.[k]||{},translation=String(t.text||"").split(/\s*;\s*/).filter(Boolean).join(" · ");
   const roman=String(t.roman||"").split(/\s*;\s*/).filter(Boolean).join(" · ");
   return '<td class="translation-cell" lang="'+k+'" dir="'+(k==="ar"||k==="he"?"rtl":"ltr")+'">'+(translation?esc(translation):'<span class="empty-cell">—</span>')+(roman?'<span class="roman-cell">'+esc(roman)+'</span>':"")+'</td>';
  }).join("");
  return '<tr><td><button class="table-word" data-open="'+esc(entry.word)+'">'+esc(entry.word)+'</button></td><td>'+esc(entry.pos)+'</td><td class="definition-cell">'+esc(entry.definition)+'</td>'+cells+'</tr>';
 }).join(""):'<tr><td colspan="8" class="empty-cell">No matching entries.</td></tr>';
}
async function wiki(term){const u="https://en.wiktionary.org/api/rest_v1/page/html/"+encodeURIComponent(term);const r=await fetch(u);if(!r.ok)throw Error("Wiktionary unavailable");return new DOMParser().parseFromString(await r.text(),"text/html")}
function textOf(el){const c=el.cloneNode(true);c.querySelectorAll("sup,.reference,.mw-editsection,style,script").forEach(x=>x.remove());return c.textContent.replace(/\s+/g," ").trim()}
function languageScope(doc,language){
const wanted=language.toLowerCase();const headings=[...doc.querySelectorAll("h2")];
const h=headings.find(x=>textOf(x).toLowerCase()===wanted)||headings.find(x=>textOf(x).toLowerCase().includes(wanted));if(!h)return null;
const box=document.createElement("div");let n=h.nextElementSibling;while(n&&n.tagName!=="H2"){box.append(n.cloneNode(true));n=n.nextElementSibling}return box;
}
function ipaFor(doc,language){const scope=languageScope(doc,language);return scope?uniq([...scope.querySelectorAll(".IPA")].map(textOf)).slice(0,2).join(" · "):""}
function romanFor(doc,language){const scope=languageScope(doc,language);return scope?uniq([...scope.querySelectorAll(".tr,.transliteration")].map(textOf)).slice(0,1).join(""):""}
function etymologyFrom(doc){
const h=[...doc.querySelectorAll("h3,h4")].find(x=>/^etymology(\s+\d+)?$/i.test(textOf(x)));if(!h)return"No etymology section was available in the retrieved entry. Open Wiktionary to inspect its full language and history sections.";
const parts=[];let n=h.nextElementSibling;while(n&&!/^H[234]$/.test(n.tagName)&&parts.join(" ").length<850){const t=textOf(n);if(t)parts.push(t);n=n.nextElementSibling}
return parts.join(" ").slice(0,850)||"The etymology heading exists, but its text could not be extracted. Open the full entry for details.";
}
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
 if(!candidates.length&&["ar","zh-CN","hi","es"].includes(lang.code)){
  const fallbackVoice=lang.code==="zh-CN"?"cmn":lang.code==="hi"?"hi":lang.code==="es"?"es":"ar";
  try{await speakWithEspeak(text,fallbackVoice)}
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
function card(lang,item){
const rawIpa=String(item.ipa||"");
const cleanIpa=rawIpa.startsWith("/")?rawIpa.slice(1):rawIpa;
const ipaValue=cleanIpa.endsWith("/")?cleanIpa.slice(0,-1):cleanIpa;
const ipa=item.ipa?'<p class="ipa">/'+esc(ipaValue)+'/</p>':'<p class="ipa missing">IPA not found in Wiktionary</p>';
const alt=item.translation?(item.alternatives.length?'<div class="alts">Alternatives: '+item.alternatives.map(esc).join(" · ")+'</div>':'<div class="alts">Primary equivalent</div>'):'<div class="alts">Translation pending</div>';
const roman=item.roman||(item.translation?(lang.code==="es"?"Latin script":"Romanization not found in Wiktionary"):"Translation pending");
const native=item.translation?esc(item.translation):"Translation pending";
const audio=item.translation?'<button class="listen" data-listen="'+lang.code+'" data-text="'+esc(lang.code==="he"?(item.speech||item.translation):item.translation)+'">▶ Listen</button>':'<span class="muted">Audio pending</span>';
return '<article class="card"><div class="card-top"><span class="lang">'+esc(lang.name)+'</span><span class="region">'+esc(lang.region)+'</span></div><p class="native" lang="'+esc(lang.speech)+'" dir="'+lang.dir+'">'+native+'</p><p class="roman">'+esc(roman)+'</p>'+ipa+'<div class="card-bottom">'+alt+audio+'</div></article>';
}
function render(result){
current=result;$("#result-word").textContent=result.word;
const wordIndex=dictionaryEntries.findIndex(entry=>entry.word.toLowerCase()===result.word.toLowerCase());
const previous=dictionaryEntries[wordIndex-1],next=dictionaryEntries[wordIndex+1];
$("#previous-word").disabled=!previous;$("#next-word").disabled=!next;
$("#previous-word").textContent=previous?"← "+previous.word:"← Previous";
$("#next-word").textContent=next?next.word+" →":"Next →";
$("#word-position").textContent=wordIndex>=0?(wordIndex+1)+" / "+dictionaryEntries.length:"";$("#ste-definition").innerHTML="<span>"+esc(result.pos)+"</span><p>"+esc(result.definition)+"</p><small>ASD-STE100 Issue 9 · approved meaning</small>"+(result.usageNote?'<p class="usage-note">'+esc(result.usageNote)+'</p>':"");$("#cards").innerHTML=result.items.map(x=>card(x.lang,x)).join("");$("#etymology-text").textContent=result.etymology;$("#etymology-link").href=result.url;
const exists=saved.some(x=>x.word.toLowerCase()===result.word.toLowerCase());$("#save-word").setAttribute("aria-pressed",String(exists));$("#save-word").textContent=exists?"★ Saved":"☆ Save word";$("#result").hidden=false;$("#empty-state").hidden=true;
}
async function lookup(word,focusResult=false){
word=word.trim();if(!word)return;busy(true);
try{
const dictionary=await loadDictionary();
const entry=dictionary.entries.find(x=>x.word.toLowerCase()===word.toLowerCase());
if(!entry) throw Error("This word is not in the ASD-STE100 Issue 9 approved dictionary. No general-purpose translation will be substituted.");
const items=LANGS.map(lang=>{const t=entry.translations?.[lang.code]||{};const translations=String(t.text||"").split(/\s*;\s*/).filter(Boolean);const romans=String(t.roman||"").split(/\s*;\s*/).filter(Boolean);const speech=String(t.speech||t.text||"").split(/\s*;\s*/).filter(Boolean);return{lang,translation:translations[0]||"",alternatives:translations.slice(1),speech:speech[0]||translations[0]||"",roman:romans[0]||"",ipa:""}});
let etymology="Etymology is separate from the controlled STE definition. Open Wiktionary for historical details.";const wikiTerm=entry.word.toLowerCase();const wikiUrl="https://en.wiktionary.org/wiki/"+encodeURIComponent(wikiTerm);
let wikiDoc=null;try{wikiDoc=await wiki(wikiTerm)}catch{}
if(wikiDoc){etymology=etymologyFrom(wikiDoc);const languageNames={"zh-CN":"Chinese",hi:"Hindi",es:"Spanish",ar:"Arabic",he:"Hebrew"};for(const item of items){const name=languageNames[item.lang.code];item.ipa=ipaFor(wikiDoc,name);if(!item.roman&&item.translation)item.roman=romanFor(wikiDoc,name)}}
render({word:entry.word,pos:entry.pos,definition:entry.definition,items,etymology,url:wikiUrl});
const pageUrl=new URL(location.href);pageUrl.searchParams.set("word",entry.word);history.replaceState(null,"",pageUrl);
if(focusResult) $("#result").scrollIntoView({behavior:"smooth",block:"start"});
$("#error").hidden=true;
}catch(e){$("#error").textContent=e.message||"Something went wrong.";$("#error").hidden=false;}
finally{busy(false);$("#empty-state").hidden=true;}
}
function renderSaved(){
$("#saved-count").textContent=saved.length+(saved.length===1?" WORD":" WORDS");
$("#clear-saved").hidden=!saved.length;
$("#saved-list").innerHTML=saved.length?saved.map(x=>'<div class="saved-item"><button class="saved-word" data-open="'+esc(x.word)+'">'+esc(x.word)+'</button><button class="remove" data-remove="'+esc(x.word)+'" aria-label="Remove '+esc(x.word)+'">×</button></div>').join(""):'<p class="muted">Words you save will appear here on this device.</p>';
}
$("#lookup-form").addEventListener("submit",e=>{e.preventDefault();lookup($("#word-input").value)});
$("#previous-word").addEventListener("click",()=>{const i=dictionaryEntries.findIndex(entry=>entry.word.toLowerCase()===current?.word.toLowerCase());if(i>0)lookup(dictionaryEntries[i-1].word,true)});
$("#next-word").addEventListener("click",()=>{const i=dictionaryEntries.findIndex(entry=>entry.word.toLowerCase()===current?.word.toLowerCase());if(i>=0&&i<dictionaryEntries.length-1)lookup(dictionaryEntries[i+1].word,true)});
$("#save-word").addEventListener("click",()=>{if(!current)return;const found=saved.some(x=>x.word.toLowerCase()===current.word.toLowerCase());saved=found?saved.filter(x=>x.word.toLowerCase()!==current.word.toLowerCase()):[{word:current.word,savedAt:new Date().toISOString()},...saved];saveSaved();$("#save-word").setAttribute("aria-pressed",String(!found));$("#save-word").textContent=found?"☆ Save word":"★ Saved"});
$("#clear-saved").addEventListener("click",()=>{if(!saved.length)return;if(!confirm("Remove all saved words?"))return;saved=[];saveSaved();if(current){$("#save-word").setAttribute("aria-pressed","false");$("#save-word").textContent="☆ Save word"}});
document.addEventListener("keydown",e=>{if(e.key!=="/"||e.ctrlKey||e.metaKey||e.altKey)return;const tag=document.activeElement?.tagName;if(tag==="INPUT"||tag==="SELECT"||tag==="TEXTAREA")return;e.preventDefault();$("#word-input").focus();$("#word-input").select()});
document.addEventListener("click",e=>{
const suggestion=e.target.closest("[data-word]");if(suggestion){$("#word-input").value=suggestion.dataset.word;lookup(suggestion.dataset.word)}
const listen=e.target.closest("[data-listen]");if(listen){const lang=LANGS.find(x=>x.code===listen.dataset.listen);if(lang)speak(listen.dataset.text,lang)}
const open=e.target.closest("[data-open]");if(open){$("#word-input").value=open.dataset.open;lookup(open.dataset.open,true)}
const remove=e.target.closest("[data-remove]");if(remove){saved=saved.filter(x=>x.word.toLowerCase()!==remove.dataset.remove.toLowerCase());saveSaved();if(current?.word.toLowerCase()===remove.dataset.remove.toLowerCase()){$("#save-word").setAttribute("aria-pressed","false");$("#save-word").textContent="☆ Save word"}}
});
renderSaved();
const initialWord=new URLSearchParams(location.search).get("word");
if(initialWord){$("#word-input").value=initialWord;lookup(initialWord)}
loadDictionary().catch(e=>{$("#browse-count").textContent="UNAVAILABLE";$("#word-list").innerHTML="<p class=\"muted\">"+esc(e.message)+"</p>"});
$("#browse-filter").addEventListener("input",()=>loadDictionary().then(d=>filterWordList(d.entries)).catch(()=>{}));
$("#coverage-filter").addEventListener("change",()=>loadDictionary().then(d=>renderWordList(d.entries)).catch(()=>{}));
$("#letter-filters").addEventListener("click",e=>{const b=e.target.closest("[data-letter]");if(!b)return;activeLetter=b.dataset.letter;loadDictionary().then(d=>renderWordList(d.entries)).catch(()=>{})});
$("#browse").addEventListener("click",e=>{const view=e.target.closest("[data-view]");if(view){browseView=view.dataset.view;document.querySelectorAll("[data-view]").forEach(b=>b.classList.toggle("active",b===view));loadDictionary().catch(()=>{});return}const sort=e.target.closest("[data-sort]");if(sort){const key=sort.dataset.sort;tableSort=tableSort.key===key?{key,direction:-tableSort.direction}:{key,direction:1};loadDictionary().catch(()=>{})}});