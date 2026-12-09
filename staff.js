/* NEXUS holiday staff schedule. Source: photographed Tystberga fritids schedule. */
(() => {
  const host = document.getElementById("staff-schedule");
  if (!host) return;
  const people = ["Mahlin","Lina","Tony","Felipe","Maryam","Annica","Bea"];
  const displayOrder = [2,0,1,3,4,5,6];
  const days = [
    {date:"2026-12-18",label:"Fredag 18 december",times:["6.00–13.30","7.00–15.30","8.00–16.30","FL","9.00–17.30","13.30–15.10","L"]},
    {date:"2026-12-21",label:"Måndag 21 december",times:["6.00–14.45","L","L","FL","9.00–17.30","Skola","7.30–16.00"]},
    {date:"2026-12-22",label:"Tisdag 22 december",times:["6.00–14.45","L","L","FL","L","7.30–16.00","10.00–17.30"]},
    {date:"2026-12-23",label:"Onsdag 23 december",times:["6.00–12.00","7.30–16.00","9.00–17.30","FL","L","L","L"]},
    {date:"2026-12-28",label:"Måndag 28 december",times:["L","L","L","6.00–14.30","L","9.00–17.30","7.30–16.00"]},
    {date:"2026-12-29",label:"Tisdag 29 december",times:["L","L","L","L","9.00–17.30","7.30–16.00","6.00–14.30"]},
    {date:"2026-12-30",label:"Onsdag 30 december",times:["L","L","L","L","9.00–17.30","6.00–14.30","7.30–16.00"]},
    {date:"2027-01-04",label:"Måndag 4 januari",times:["L","6.00–14.30","7.00–15.30","8.00–16.30","9.00–17.30","L","(7.30–16.00)"]},
    {date:"2027-01-05",label:"Tisdag 5 januari",times:["Tid?","Tid?","Tid?","Tid?","Tid?","L","(7.30–16.00)"]},
    {date:"2027-01-07",label:"Torsdag 7 januari",times:["6.00–14.30","7.00–15.30","8.00–16.30","9.00–17.30","L","L","(7.30–16.00)"]},
    {date:"2027-01-08",label:"Fredag 8 januari",times:["6.00–13.30","7.00–15.30","8.00–16.30","8.00–16.30","9.00–17.30","Skola","L"]},
    {date:"2027-01-09",label:"Lördag 9 januari",times:null}
  ];
  const today = new Date();
  today.setHours(0,0,0,0);
  const end = new Date("2027-01-09T23:59:59");
  const visible = days.filter(day => {
    const d = new Date(day.date + "T12:00:00");
    return d >= today && d <= end;
  });
  const esc = value => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  if (!visible.length) {
    host.innerHTML = '<div class="staff-empty">Det finns inga fler schemalagda dagar i den här perioden.</div>';
    return;
  }
  host.innerHTML = visible.map(day => {
    if (!day.times) return '<article class="staff-day"><h3>'+esc(day.label)+'</h3><div class="staff-empty">Inga arbetstider angivna i underlaget.</div></article>';
    return '<article class="staff-day"><h3>'+esc(day.label)+'</h3>'+displayOrder.map(i => {
      const person = people[i];
      const value = day.times[i];
      const cls = person === "Tony" ? "staff-person tony" : "staff-person";
      const valueClass = value === "L" ? "off" : value === "Tid?" ? "unknown" : "";
      const shown = value === "L" ? "Ledig" : value === "FL" ? "Föräldraledig" : value;
      return '<div class="'+cls+'"><strong>'+esc(person)+'</strong><span class="'+valueClass+'">'+esc(shown)+'</span></div>';
    }).join("")+'</article>';
  }).join("");
})();
