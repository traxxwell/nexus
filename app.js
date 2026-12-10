/* NEXUS starter — Time Bank. All time-bank writes are performed by atomic database RPCs. */
const $ = (id) => document.getElementById(id);
const SETTINGS_KEY = "nexus.settings.v1";
const FOCUS_KEY = "nexus.focus.v1";
let client = null;
let workspaceKey = "";
let balanceMinutes = 0;
let historyRows = [];
let visibleHistoryCount = 10;

function localDateKey(date = new Date()) {
  const y = date.getFullYear(), m = String(date.getMonth()+1).padStart(2,"0"), d = String(date.getDate()).padStart(2,"0");
  return `${y}-${m}-${d}`;
}
function fmtMinutes(total) {
  const sign = total < 0 ? "-" : "";
  const n = Math.abs(total);
  return `${sign}${String(Math.floor(n/60)).padStart(2,"0")}:${String(n%60).padStart(2,"0")}`;
}
function niceDate(value) {
  return new Intl.DateTimeFormat("sv-SE",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(new Date(`${value}T12:00:00`));
}
function updateClock() {
  const now = new Date();
  $("clock").textContent = new Intl.DateTimeFormat("sv-SE",{hour:"2-digit",minute:"2-digit"}).format(now);
  $("date-line").textContent = new Intl.DateTimeFormat("sv-SE",{weekday:"long",day:"numeric",month:"long"}).format(now);
  $("today-label").textContent = new Intl.DateTimeFormat("en",{weekday:"long",month:"long",day:"numeric"}).format(now).toUpperCase();
  const h=now.getHours();
  $("greeting").textContent = h<10 ? "God morgon." : h<17 ? "Dags att få saker gjorda." : "Dags att varva ner.";
  updateButtons();
}
function updateButtons() {
  const now = new Date(), isWednesday = now.getDay() === 3, today = localDateKey(now);
  const already = historyRows.some(x => x.kind === "earn" && x.event_date === today);
  $("earn-btn").disabled = !isWednesday || already || !client;
  $("spend-btn").disabled = balanceMinutes < 30 || !client;
  $("earn-btn").querySelector("small").textContent = !isWednesday ? "Tillgänglig på onsdagar" : already ? "Redan registrerad idag" : "Registrera +30 min";
  $("bank-message").textContent = !client
    ? "Tidsbanken är inte ansluten ännu. Öppna ⚙ för att koppla molnsynkronisering."
    : !isWednesday ? "Ingen rast registreras automatiskt. På onsdagar kan du lägga till 30 minuter."
    : already ? "Dagens rast är redan registrerad. Välkommen tillbaka!"
    : "Onsdag! Klicka en gång för att lägga till 30 minuter.";
  $("balance-fill").style.width = `${Math.min(100, balanceMinutes / 300 * 100)}%`;
}
function renderHistory() {
  const host=$("history");
  if (!historyRows.length) { host.innerHTML='<div class="empty-state">Inga registreringar ännu.</div>'; return; }
  const visibleRows=historyRows.slice(0,visibleHistoryCount);
  host.innerHTML=visibleRows.map(row=>{
    const plus=row.kind==="earn";
    return `<div class="history-item"><span class="history-symbol ${plus?"plus":"minus"}">${plus?"＋":"−"}</span><div class="history-copy"><b>${plus?"Ingen rast registrerad":"Uttag av rast"}</b><small>${niceDate(row.event_date)}</small></div><span class="history-amount ${plus?"plus":"minus"}">${plus?"+":"−"}30 min</span><button class="delete-entry" type="button" data-entry-id="${row.id}" aria-label="Ta bort registrering" title="Ta bort">×</button></div>`;
  }).join("") + (historyRows.length>visibleHistoryCount ? `<button class="history-more" type="button" id="history-more">Visa fler (${historyRows.length-visibleHistoryCount})</button>` : "");
}
function render() {
  $("balance").textContent=fmtMinutes(balanceMinutes);
  const wholeBreaks=Math.floor(balanceMinutes/30); const status=$("balance-status"); status.textContent=wholeBreaks===0?"INGEN RAST TILLGÄNGLIG":wholeBreaks===1?"1 RAST TILLGÄNGLIG":`${wholeBreaks} RASTER TILLGÄNGLIGA`; status.classList.toggle("empty",wholeBreaks===0);
  renderHistory(); updateButtons();
}
function toast(message) {
  $("toast").textContent=message; $("toast").classList.add("show");
  setTimeout(()=>$("toast").classList.remove("show"),2600);
}
function getSettings() {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)||"{}"); } catch { return {}; }
}
async function connect() {
  const cfg=getSettings();
  if (!cfg.url || !cfg.key || !cfg.workspace) {
    client=null; $("connection-label").textContent="LOKALT LÄGE"; balanceMinutes=0; historyRows=[]; render(); return;
  }
  try {
    client=window.supabase.createClient(cfg.url.replace(/\/$/,""),cfg.key);
    workspaceKey=cfg.workspace;
    $("connection-label").textContent="ANSLUTER";
    const {data,error}=await client.rpc("nexus_timebank_state",{p_workspace_key:workspaceKey});
    if(error) throw error;
    balanceMinutes=data.balance_minutes||0;
    historyRows=data.entries||[];
    $("connection-label").textContent="MOLNSYNK";
    render();
  } catch(err) {
    client=null; $("connection-label").textContent="EJ ANSLUTEN";
    $("bank-message").textContent="Kunde inte ansluta: "+(err.message||"kontrollera inställningarna");
    render();
  }
}
async function runAction(rpc, successMessage) {
  if(!client) return;
  $("earn-btn").disabled=true; $("spend-btn").disabled=true;
  const {data,error}=await client.rpc(rpc,{p_workspace_key:workspaceKey});
  if(error) { toast(error.message.includes("already")?"Den här onsdagen är redan registrerad.":error.message); updateButtons(); return; }
  balanceMinutes=data.balance_minutes; historyRows=data.entries||historyRows; render(); toast(successMessage);
}
$("history").addEventListener("click",async(event)=>{
  const moreButton=event.target.closest("#history-more");
  if(moreButton){ visibleHistoryCount+=10; renderHistory(); return; }
  const button=event.target.closest(".delete-entry");
  if(!button || !client) return;
  const entry=historyRows.find(row=>row.id===button.dataset.entryId);
  if(!entry) return;
  const label=entry.kind==="earn" ? "registreringen av utebliven rast" : "uttaget av rast";
  if(!window.confirm(`Vill du ta bort ${label} från ${niceDate(entry.event_date)}? Saldo och historik räknas om.`)) return;
  button.disabled=true;
  try {
    const {data,error}=await client.rpc("nexus_timebank_delete_entry",{
      p_workspace_key:workspaceKey,
      p_entry_id:entry.id
    });
    if(error) throw error;
    balanceMinutes=data.balance_minutes||0;
    historyRows=data.entries||[];
    render();
    toast("Registreringen har tagits bort.");
  } catch(err) {
    button.disabled=false;
    toast("Kunde inte ta bort registreringen: "+(err.message||"okänt fel"));
  }
});
$("earn-btn").addEventListener("click",()=>runAction("nexus_timebank_earn","30 minuter har lagts till i tidsbanken."));
$("spend-btn").addEventListener("click",()=>runAction("nexus_timebank_spend","30 minuter har tagits ut."));
$("settings-btn").addEventListener("click",()=>{
  const cfg=getSettings(); $("supabase-url").value=cfg.url||""; $("supabase-key").value=cfg.key||""; $("workspace-key").value=cfg.workspace||"";
  $("settings-dialog").showModal();
});
$("save-settings").addEventListener("click",async()=>{
  const cfg={url:$("supabase-url").value.trim(),key:$("supabase-key").value.trim(),workspace:$("workspace-key").value.trim()};
  if(!cfg.url||!cfg.key||!cfg.workspace){$("settings-status").textContent="Fyll i alla tre fält.";return;}
  localStorage.setItem(SETTINGS_KEY,JSON.stringify(cfg)); $("settings-status").textContent="Sparat. Ansluter…";
  await connect(); $("settings-dialog").close(); toast("Anslutningsinställningar sparade.");
});
$("reset-timebank").addEventListener("click",async()=>{
  if(!client || !workspaceKey) { toast("Anslut tidbanken först."); return; }
  if(!window.confirm("Vill du nollställa hela tidbanken? Saldot blir 00:00 och all historik raderas permanent.")) return;
  const button=$("reset-timebank");
  button.disabled=true;
  try {
    const {data,error}=await client.rpc("nexus_timebank_reset",{p_workspace_key:workspaceKey});
    if(error) throw error;
    balanceMinutes=data.balance_minutes||0;
    historyRows=data.entries||[];
    render();
    toast("Tidbanken är nollställd.");
  } catch(err) {
    toast("Kunde inte nollställa: "+(err.message||"okänt fel"));
  } finally { button.disabled=false; }
});
$("clear-settings").addEventListener("click",()=>{
  localStorage.removeItem(SETTINGS_KEY); client=null; workspaceKey=""; balanceMinutes=0; historyRows=[]; render();
  $("settings-dialog").close(); toast("Molnanslutningen har rensats.");
});
$("focus-form").addEventListener("submit",e=>{
  e.preventDefault(); const value=$("focus-input").value.trim(); if(!value)return;
  localStorage.setItem(FOCUS_KEY,JSON.stringify({date:localDateKey(),value})); showFocus(); $("focus-input").value="";
});
function showFocus(){
  try {const f=JSON.parse(localStorage.getItem(FOCUS_KEY)||"null"); const el=$("focus-display");
    if(f&&f.date===localDateKey()){el.textContent=f.value;el.classList.remove("empty");}
    else {el.textContent="Inget fokus registrerat ännu.";el.classList.add("empty");}
  } catch {}
}
document.querySelectorAll("button.quick-link").forEach(btn=>btn.addEventListener("click",()=>toast(`${btn.dataset.note} byggs i en kommande version.`)));
updateClock(); setInterval(updateClock,15000); showFocus(); connect();