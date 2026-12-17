// ====== KONFIGURACJA: podłączenie silnika systemu eksperckiego ======

async function askBackend(question, topicId, history){
  // return localExpert(question, topicId);
	const headers = new Headers();
	headers.append('Content-Type', 'application/json');
  const res = await fetch("http://localhost:11434/api/generate", {
	method: 'POST',
	headers: headers,
        body: JSON.stringify({
		model: "cybersecurity_model_10",
		prompt: question,
		stream: false
	})
  });
  const json = await res.json();
  return json.response;
}

// ====== Demo bazy wiedzy (reguły słów kluczowych) ======
const KB=[
 {k:["phishing","wyłudz","podejrzany mail","sms","link"],
  t:"To wygląda na phishing. Sprawdź:\n• adres nadawcy i domenę w linku (najedź kursorem),\n• presję czasu („konto zostanie zablokowane”),\n• prośbę o hasło lub kod.\n\nNie klikaj w link. Zgłoś wiadomość i usuń ją. Jeśli już kliknąłeś/aś, zmień hasło i włącz MFA.",
  c:["Kliknąłem w link","Jak zgłosić phishing?"]},
 {k:["hasł","haslo","mfa","2fa","uwierzyteln"],
  t:"Dobre praktyki:\n• długa fraza hasłowa (min. 14 znaków), unikalna dla każdego konta,\n• menedżer haseł,\n• MFA – najlepiej klucz sprzętowy lub aplikacja, nie SMS.",
  c:["Czym jest klucz FIDO2?","Co jeśli hasło wyciekło?"]},
 {k:["ransomware","szyfrowan","okup","wirus"],
  t:"Podejrzewasz ransomware? Działaj od razu:\n1. odłącz urządzenie od sieci (nie wyłączaj zasilania),\n2. nie płać okupu,\n3. powiadom administratora / zespół IT,\n4. sprawdź kopie zapasowe (offline).\n\nZachowaj notatkę ze szczegółami: kiedy, jaki plik, jaki komunikat.",
  c:["Jak robić backup 3-2-1?","Zgłoszenie incydentu"]},
 {k:["wifi","wi-fi","sieć","router","vpn"],
  t:"Dla sieci domowej: WPA3 (lub WPA2-AES), zmień domyślne hasło routera, aktualizuj firmware, wyłącz WPS. W publicznym Wi-Fi unikaj logowania do ważnych usług bez VPN.",
  c:["Czy VPN wystarczy?","Jak sprawdzić urządzenia w sieci?"]},
 {k:["incydent","włam","wyciek","atak","zgłos"],
  t:"Procedura reagowania na incydent: wykrycie → izolacja → zabezpieczenie dowodów → usunięcie przyczyny → przywrócenie → wnioski. W Polsce incydenty możesz zgłosić do CSIRT NASK (incydent.cert.pl).",
  c:["Co zabezpieczyć jako dowody?","Phishing"]}
];
const FALLBACK={t:"Nie mam jeszcze reguły dla tego pytania. Opisz problem dokładniej: co się stało, na jakim urządzeniu i kiedy? Mogę pomóc przy phishingu, hasłach, ransomware, sieciach i incydentach.",c:["Phishing","Password and MFA","Ransomware"]};
function localExpert(q){
  const s=q.toLowerCase();
  return KB.find(r=>r.k.some(w=>s.includes(w))) ? (r=>({text:r.t,chips:r.c}))(KB.find(r=>r.k.some(w=>s.includes(w)))) : {text:FALLBACK.t,chips:FALLBACK.c};
}

// ====== Tematy (lista rozmów) ======
const TOPICS=[
 {id:"start",icon:"🛡️",color:"#0084ff",title:"CyberExpert",sub:"Ask a question about cybersecurity",hello:"Hi! I'm a cybersecurity agent. Ask me a security question!",chips:["Phishing","Passwords and MFA","Ransomware"]},
 {id:"phishing",icon:"🎣",color:"#e8590c",title:"Phishing",sub:"Podejrzane maile i SMS-y",hello:"Dostałeś/aś podejrzaną wiadomość? Opisz ją lub wklej treść bez danych osobowych.",chips:["Jak rozpoznać phishing?","Kliknąłem w link"]},
 {id:"hasla",icon:"🔑",color:"#7048e8",title:"Hasła i MFA",sub:"Konta, menedżery, klucze",hello:"Zapytaj o hasła, menedżery haseł lub uwierzytelnianie wieloskładnikowe.",chips:["Jakie hasło jest bezpieczne?","Czym jest MFA?"]},
 {id:"ransom",icon:"🔒",color:"#c92a2a",title:"Ransomware",sub:"Szyfrowanie plików i okup",hello:"Pliki zaszyfrowane lub dziwny komunikat? Powiedz, co widzisz na ekranie.",chips:["Pliki są zaszyfrowane","Jak robić backup 3-2-1?"]},
 {id:"siec",icon:"📶",color:"#0c8599",title:"Sieci i Wi-Fi",sub:"Router, VPN, sieci publiczne",hello:"Pytania o router, Wi-Fi i VPN? Pytaj śmiało.",chips:["Jak zabezpieczyć router?","Czy VPN wystarczy?"]},
 {id:"incydent",icon:"🚨",color:"#2b8a3e",title:"Zgłoszenie incydentu",sub:"Co robić po ataku",hello:"Jeśli doszło do incydentu, opisz krótko sytuację. Podpowiem kolejne kroki.",chips:["Mam wyciek danych","Co zabezpieczyć jako dowody?"]}
];

const state={}; // id -> {msgs:[{from,text}], chips}
let cur=null,busy=false;
const $=id=>document.getElementById(id);
const list=$("list"),msgs=$("msgs"),inp=$("in"),sendBtn=$("send");

function av(t,cls=""){return `<div class="av ${cls}" style="background:${t.color}">${t.icon}</div>`}
function renderList(){
  const f=$("q").value.trim().toLowerCase();
  list.innerHTML=TOPICS.filter(t=>!f||t.title.toLowerCase().includes(f)).map(t=>{
    const last=(state[t.id]&&state[t.id].msgs.slice(-1)[0])||null;
    const sub=last?(last.from==="me"?"Ty: ":"")+last.text.replace(/\n/g," "):t.sub;
    return `<button class="conv ${cur===t.id?"active":""}" data-id="${t.id}">${av(t)}<span><b>${t.title}</b><small>${esc(sub)}</small></span></button>`;
  }).join("");
}
function esc(s){return s.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
function open(id){
  cur=id;const t=TOPICS.find(x=>x.id===id);
  if(!state[id]){state[id]={msgs:[{from:"bot",text:t.hello}],chips:t.chips}}
  $("app").classList.add("chat");
  $("hav").outerHTML=`<div class="av sm" id="hav" style="background:${t.color}">${t.icon}</div>`;
  $("htitle").textContent=t.title;
  renderList();renderMsgs();inp.focus({preventScroll:true});
}
function renderMsgs(typing){
  const t=TOPICS.find(x=>x.id===cur),s=state[cur];
  let h=`<div class="intro">${av(t)}<b>${t.title}</b><br><small>CyberExpert · Expert system for cybersecurity</small></div><div class="time">Today</div>`;
  s.msgs.forEach((m,i)=>{
    const next=s.msgs[i+1],last=!next||next.from!==m.from,cont=i>0&&s.msgs[i-1].from===m.from;
    h+=`<div class="row ${m.from==="me"?"me":"bot"} ${last?"last":""} ${cont?"cont":""}">${m.from==="bot"?av(t,"xs"):""}<div class="b">${esc(m.text)}</div></div>`;
  });
  if(typing)h+=`<div class="row bot typing last">${av(t,"xs")}<div class="b"><i></i><i></i><i></i></div></div>`;
  else if(s.msgs.length>1&&s.msgs.slice(-1)[0].from==="me")h+=`<div class="seen">Wysłano</div>`;
  msgs.innerHTML=h;
  if(!typing&&!busy&&s.chips&&s.chips.length)msgs.insertAdjacentHTML("beforeend",`<div class="chips">${s.chips.map(c=>`<button class="chip">${esc(c)}</button>`).join("")}</div>`);
  msgs.scrollTop=msgs.scrollHeight;
}
async function send(text){
  text=text.trim();if(!text||busy||!cur)return;
  const id=cur,s=state[id];
  s.msgs.push({from:"me",text});s.chips=[];inp.value="";grow();sendBtn.disabled=true;busy=true;
  renderList();renderMsgs(true);
  const t0=Date.now();
  let r;
  try{r=await askBackend(text,id,s.msgs)}catch(e){r={text:"Nie udało się połączyć z systemem eksperckim. Spróbuj ponownie za chwilę.",chips:[]}}
  await new Promise(ok=>setTimeout(ok,Math.max(0,700-(Date.now()-t0))));
  s.msgs.push({from:"bot",text:r});s.chips=r.chips||[];busy=false;
  renderList();if(cur===id)renderMsgs();
}
function grow(){inp.style.height="auto";inp.style.height=Math.min(inp.scrollHeight,120)+"px"}
list.addEventListener("click",e=>{const b=e.target.closest(".conv");if(b)open(b.dataset.id)});
msgs.addEventListener("click",e=>{const c=e.target.closest(".chip");if(c)send(c.textContent)});
$("q").addEventListener("input",renderList);
$("back").addEventListener("click",()=>{$("app").classList.remove("chat")});
inp.addEventListener("input",()=>{grow();sendBtn.disabled=!inp.value.trim()||busy});
inp.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send(inp.value)}});
sendBtn.addEventListener("click",()=>send(inp.value));
renderList();open("start");
if(matchMedia("(max-width:760px)").matches)$("app").classList.remove("chat");
