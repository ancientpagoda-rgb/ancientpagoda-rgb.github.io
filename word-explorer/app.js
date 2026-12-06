const LANGS=[
{code:"zh-CN",name:"Chinese",region:"Mandarin · Simplified",speech:"zh-CN",dir:"ltr"},
{code:"hi",name:"Hindi",region:"India",speech:"hi-IN",dir:"ltr"},
{code:"es",name:"Spanish",region:"General",speech:"es-ES",dir:"ltr"},
{code:"ar",name:"Arabic",region:"Modern Standard",speech:"ar",dir:"rtl"},
{code:"he",name:"Hebrew",region:"Modern Israeli",speech:"he-IL",dir:"rtl"}
];
const $=s=>document.querySelector(s),KEY="word-explorer-saved-v1";
let current=null,saved=loadSaved();
function loadSaved(){try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch{return[]}}
function saveSaved(){localStorage.setItem(KEY,JSON.stringify(saved));renderSaved()}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function uniq(a){return [...new Set(a.map(x=>String(x||"").trim()).filter(Boolean))]}
function busy(v){$("#search-button").disabled=v;$("#search-button").textContent=v?"Looking…":"Explore ↗";$("#loading").hidden=!v;if(v){$("#empty-state").hidden=true;$("#result").hidden=true;$("#error").hidden=true}}
async function translate(word,lang){
const url="https://api.mymemory.translated.net/get?q="+encodeURIComponent(word)+"&langpair=en%7C"+encodeURIComponent(lang.code);
const r=await fetch(url);if(!r.ok)throw Error("Translation service error "+r.status);
const d=await r.json();if(d.responseStatus!==200||!d.responseData?.translatedText)throw Error(d.responseDetails||"No translation found");
const choices=uniq([d.responseData.translatedText,...(d.matches||[]).map(x=>x.translation)]).filter(x=>x.toLowerCase()!==word.toLowerCase());
return{translation:choices[0]||d.responseData.translatedText,alternatives:choices.slice(1,4)};
}
async function wiki(term){const u="https://en.wiktionary.org/api/rest_v1/page/html/"+encodeURIComponent(term);const r=await fetch(u);if(!r.ok)throw Error("Wiktionary unavailable");return new DOMParser().parseFromString(await r.text(),"text/html")}
function textOf(el){const c=el.cloneNode(true);c.querySelectorAll("sup,.reference,.mw-editsection,style,script").forEach(x=>x.remove());return c.textContent.replace(/\s+/g," ").trim()}
function languageScope(doc,language){
const h=[...doc.querySelectorAll("h2")].find(x=>textOf(x).toLowerCase().includes(language.toLowerCase()));if(!h)return doc;
const box=document.createElement("div");let n=h.nextElementSibling;while(n&&n.tagName!=="H2"){box.append(n.cloneNode(true));n=n.nextElementSibling}return box;
}
function ipaFor(doc,language){return uniq([...languageScope(doc,language).querySelectorAll(".IPA")].map(textOf)).slice(0,2).join(" · ")}
function romanFor(doc,language){return uniq([...languageScope(doc,language).querySelectorAll(".tr,.transliteration")].map(textOf)).slice(0,1).join("")}
async function getPronunciation(term,lang){
try{const d=await wiki(term);const name=({"zh-CN":"Chinese",hi:"Hindi",es:"Spanish",ar:"Arabic",he:"Hebrew"})[lang.code];return{ipa:ipaFor(d,name),roman:romanFor(d,name)}}catch{return{ipa:"",roman:""}}
}
function etymologyFrom(doc){
const h=[...doc.querySelectorAll("h3,h4")].find(x=>/^etymology(\s+\d+)?$/i.test(textOf(x)));if(!h)return"No etymology section was available in the retrieved entry. Open Wiktionary to inspect its full language and history sections.";
const parts=[];let n=h.nextElementSibling;while(n&&!/^H[234]$/.test(n.tagName)&&parts.join(" ").length<850){const t=textOf(n);if(t)parts.push(t);n=n.nextElementSibling}
return parts.join(" ").slice(0,850)||"The etymology heading exists, but its text could not be extracted. Open the full entry for details.";
}
function speak(text,lang){if(!("speechSynthesis"in window)){alert("Speech playback is not supported by this browser.");return}speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=lang.speech;u.rate=.88;const voices=speechSynthesis.getVoices();u.voice=voices.find(v=>v.lang.toLowerCase()===lang.speech.toLowerCase())||voices.find(v=>v.lang.toLowerCase().startsWith(lang.code.split("-")[0]))||null;speechSynthesis.speak(u)}
function card(lang,item){
const ipa=item.ipa?'<p class="ipa">/'+esc(item.ipa.replace(/^\/+|\/+$/g,""))+'/</p>':'<p class="ipa missing">IPA not found in Wiktionary</p>';
const alt=item.alternatives.length?'<div class="alts">Also found: '+item.alternatives.map(esc).join(" · ")+'</div>':'<div class="alts">Primary translation</div>';
const roman=item.roman||(lang.code==="es"?"Latin script":"Romanization not found in Wiktionary");
return '<article class="card"><div class="card-top"><span class="lang">'+esc(lang.name)+'</span><span class="region">'+esc(lang.region)+'</span></div><p class="native" lang="'+esc(lang.speech)+'" dir="'+lang.dir+'">'+esc(item.translation)+'</p><p class="roman">'+esc(roman)+'</p>'+ipa+'<div class="card-bottom">'+alt+'<button class="listen" data-listen="'+lang.code+'" data-text="'+esc(item.translation)+'">▶ Listen</button></div></article>';
}
function render(result){
current=result;$("#result-word").textContent=result.word;$("#cards").innerHTML=result.items.map(x=>card(x.lang,x)).join("");$("#etymology-text").textContent=result.etymology;$("#etymology-link").href=result.url;
const exists=saved.some(x=>x.word.toLowerCase()===result.word.toLowerCase());$("#save-word").setAttribute("aria-pressed",String(exists));$("#save-word").textContent=exists?"★ Saved":"☆ Save word";$("#result").hidden=false;$("#empty-state").hidden=true;
}
async function lookup(word){
word=word.trim();if(!word)return;busy(true);
try{
const translated=await Promise.all(LANGS.map(async lang=>{try{return{lang,...await translate(word,lang.code),ipa:""}}catch(e){return{lang,translation:"",alternatives:[],ipa:"",error:e.message}}}));
const valid=translated.filter(x=>x.translation);if(!valid.length)throw Error("No translations were returned. Try another word or try again shortly.");
const items=await Promise.all(valid.map(async x=>({...x,...await getPronunciation(x.translation,x.lang)})));
let etymology="The English Wiktionary entry could not be loaded.";const url="https://en.wiktionary.org/wiki/"+encodeURIComponent(word);
try{etymology=etymologyFrom(await wiki(word))}catch{}
render({word,items,etymology,url});
if(valid.length<LANGS.length){$("#error").textContent="Some languages could not be translated: "+translated.filter(x=>!x.translation).map(x=>x.lang.name).join(", ")+".";$("#error").hidden=false}
}catch(e){$("#error").textContent=e.message||"Something went wrong.";$("#error").hidden=false;$("#empty-state").hidden=false}
finally{busy(false)}
}
function renderSaved(){
$("#saved-count").textContent=saved.length+(saved.length===1?" WORD":" WORDS");
$("#saved-list").innerHTML=saved.length?saved.map(x=>'<div class="saved-item"><button class="saved-word" data-open="'+esc(x.word)+'">'+esc(x.word)+'</button><button class="remove" data-remove="'+esc(x.word)+'" aria-label="Remove '+esc(x.word)+'">×</button></div>').join(""):'<p class="muted">Words you save will appear here on this device.</p>';
}
$("#lookup-form").addEventListener("submit",e=>{e.preventDefault();lookup($("#word-input").value)});
$("#save-word").addEventListener("click",()=>{if(!current)return;const found=saved.some(x=>x.word.toLowerCase()===current.word.toLowerCase());saved=found?saved.filter(x=>x.word.toLowerCase()!==current.word.toLowerCase()):[{word:current.word,savedAt:new Date().toISOString()},...saved];saveSaved();$("#save-word").setAttribute("aria-pressed",String(!found));$("#save-word").textContent=found?"☆ Save word":"★ Saved"});
document.addEventListener("click",e=>{
const suggestion=e.target.closest("[data-word]");if(suggestion){$("#word-input").value=suggestion.dataset.word;lookup(suggestion.dataset.word)}
const listen=e.target.closest("[data-listen]");if(listen){const lang=LANGS.find(x=>x.code===listen.dataset.listen);if(lang)speak(listen.dataset.text,lang)}
const open=e.target.closest("[data-open]");if(open){$("#word-input").value=open.dataset.open;lookup(open.dataset.open);scrollTo({top:0,behavior:"smooth"})}
const remove=e.target.closest("[data-remove]");if(remove){saved=saved.filter(x=>x.word.toLowerCase()!==remove.dataset.remove.toLowerCase());saveSaved();if(current?.word.toLowerCase()===remove.dataset.remove.toLowerCase()){$("#save-word").setAttribute("aria-pressed","false");$("#save-word").textContent="☆ Save word"}}
});
renderSaved();