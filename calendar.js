(() => {
  const ENDPOINT = "https://pzrfskaqdyypejmiwnui.supabase.co/functions/v1/nexus-calendar";
  const host = document.getElementById("calendar-events");
  const status = document.getElementById("calendar-status");
  const refresh = document.getElementById("calendar-refresh");
  if (!host || !status) return;

  function eventDate(item) {
    const v = item.value;
    if (item.allDay) return new Date(Number(v.slice(0,4)), Number(v.slice(4,6))-1, Number(v.slice(6,8)));
    if (item.utc) return new Date(v.slice(0,4)+"-"+v.slice(4,6)+"-"+v.slice(6,8)+"T"+v.slice(9,11)+":"+v.slice(11,13)+":"+v.slice(13,15)+"Z");
    return new Date(Number(v.slice(0,4)), Number(v.slice(4,6))-1, Number(v.slice(6,8)), Number(v.slice(9,11)), Number(v.slice(11,13)), Number(v.slice(13,15)));
  }
  function fmtDay(date) {
    return new Intl.DateTimeFormat("sv-SE", { weekday:"short", day:"numeric", month:"short" }).format(date);
  }
  function fmtTime(date, allDay) {
    return allDay ? "Heldag" : new Intl.DateTimeFormat("sv-SE", { hour:"2-digit", minute:"2-digit" }).format(date);
  }
  function render(events) {
    const now = new Date();
    const limit = new Date(now); limit.setDate(limit.getDate()+8); limit.setHours(0,0,0,0);
    const list = events.map(e => ({...e, date:eventDate(e.start), allDay:e.start.allDay}))
      .filter(e => !Number.isNaN(e.date.getTime()) && e.date < limit && (e.date >= new Date(now.getFullYear(),now.getMonth(),now.getDate())))
      .sort((a,b)=>a.date-b.date).slice(0,12);
    if (!list.length) {
      host.innerHTML = '<div class="calendar-empty">Inga kommande händelser i kalendern.</div>';
      return;
    }
    host.innerHTML = list.map(e => '<div class="calendar-event"><div class="calendar-date"><b>'+fmtDay(e.date)+'</b><small>'+fmtTime(e.date,e.allDay)+'</small></div><div class="calendar-event-info"><b>'+escapeHtml(e.title)+'</b>'+(e.location?'<small>'+escapeHtml(e.location)+'</small>':'')+'</div></div>').join("");
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }
  async function load() {
    status.textContent = "Hämtar kalender…";
    refresh.disabled = true;
    try {
      const response = await fetch(ENDPOINT, { cache:"no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Kunde inte hämta kalendern.");
      render(data.events || []);
      status.textContent = "Uppdaterad " + new Intl.DateTimeFormat("sv-SE",{hour:"2-digit",minute:"2-digit"}).format(new Date(data.updatedAt));
    } catch (error) {
      host.innerHTML = '<div class="calendar-empty">Kalendern kunde inte laddas just nu.</div>';
      status.textContent = error.message || "Anslutningsfel";
    } finally { refresh.disabled = false; }
  }
  refresh?.addEventListener("click", load);
  load();
  setInterval(load, 5*60*1000);
})();