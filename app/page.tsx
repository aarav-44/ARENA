
"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

type Tournament = {
  id: string;
  name: string;
  team_a: string;
  team_b: string;
  score_a: number;
  score_b: number;
  team_a_extra_points: number;
  team_b_extra_points: number;
};

type Medal = "gold" | "silver" | "bronze";
type Winner = { id: string; sport: string; winner_name: string; winner_team: "team_a" | "team_b" | null; medal_type: Medal };

type News = {
  id: string;
  title: string;
  body: string;
  image_url: string;
  created_at: string;
  category: string;
  is_pinned: boolean;
  image_urls: string[] | null;
};

type ArenaEvent = {
  id: string; title: string; sport: string; event_date: string; start_time: string; venue: string;
};
type ArenaMatch = { id:string; title:string; sport:string; round_name:string; match_date:string|null; venue:string; team_a:string; team_b:string; score_a:number; score_b:number; status:string; next_match_id:string|null; next_slot:"team_a"|"team_b"|null; winner_team:"team_a"|"team_b"|null };
type ArenaPlayer = { id:string; name:string; team:string; sport:string; class_label:string; stats:string; award:string|null };
type GalleryPhoto = { id:string; image_url:string; caption:string; sport:string; created_at:string };
type ArenaNotice = { id:string; title:string; body:string; category:string; created_at:string };
type ArenaAdmin = { id:string; user_id:string; role:string; created_at:string };

const SPORTS = [
  "Carrom 7-18 Years Old",
  "Carrom Men",
  "Carrom Women",
  "Football 7-11 Years Old",
  "Football 12-18 Years Old",
  "Football Men",
  "Cricket 7-11 Years Old",
  "Cricket 12-18 Years Old",
  "Cricket Men",
  "Cricket Women",
  "Chess 7-18 Years Old",
  "Chess Men",
  "Chess Women",
  "Table Tennis 7-18 Years Old",
  "Table Tennis Men",
  "Badminton 7-11 Years Old",
  "Badminton 12-18 Years Old",
  "Badminton Men",
  "Badminton Women",
  "Kho-kho 7-11 Years Old",
  "Kho-kho 12-18 Years Old",
  "Kho-kho Women",
  "Walkathon",
  "Duothon",
  "Cyclothon",
  "Fitrocks",
  "Pickleball"
];

function getIndiaDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());

  const values = Object.fromEntries(parts.map(p => [p.type, p.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function formatTime(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour = hours % 12 || 12;
  return `${hour}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

function oneHourLater(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  const total = (hours * 60 + minutes + 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}${String(total % 60).padStart(2, "0")}00`;
}


function MatchCard({match,isOwner,matches,onSave,onLink}:{match:ArenaMatch;isOwner:boolean;matches:ArenaMatch[];onSave:(match:ArenaMatch,a:number,b:number,status:string)=>void;onLink:(match:ArenaMatch,nextId:string,slot:"team_a"|"team_b")=>void}){
  const [a,setA]=useState(String(match.score_a)); const [b,setB]=useState(String(match.score_b)); const [status,setStatus]=useState(match.status); const [nextId,setNextId]=useState(match.next_match_id||""); const [slot,setSlot]=useState<"team_a"|"team_b">(match.next_slot||"team_a");
  useEffect(()=>{setA(String(match.score_a));setB(String(match.score_b));setStatus(match.status);setNextId(match.next_match_id||"");setSlot(match.next_slot||"team_a");},[match.score_a,match.score_b,match.status,match.next_match_id,match.next_slot]);
  return <article className="panel match-card"><div className="row spread"><div><span className="badge">{match.round_name}</span><h3>{match.title}</h3><p className="muted">{match.sport} · {match.match_date||"Date TBD"} · {match.venue||"Venue TBD"}</p></div><span className="badge">{status}</span></div><div className="match-score-row"><strong>{match.team_a||"Team A"}</strong><div className="row">{isOwner?<><input type="number" min="0" value={a} onChange={e=>setA(e.target.value)} aria-label="Team A score"/><b>:</b><input type="number" min="0" value={b} onChange={e=>setB(e.target.value)} aria-label="Team B score"/></>:<strong>{match.score_a} : {match.score_b}</strong>}</div><strong>{match.team_b||"Team B"}</strong></div>{isOwner&&<div className="row wrap"><select value={status} onChange={e=>setStatus(e.target.value)}><option>Scheduled</option><option>Live</option><option>Completed</option><option>Postponed</option></select><button className="btn primary" onClick={()=>onSave(match,Number(a),Number(b),status)}>Save score</button></div>}{isOwner&&<div className="row wrap"><select value={nextId} onChange={e=>setNextId(e.target.value)}><option value="">No next-round match</option>{matches.filter(m=>m.id!==match.id).map(m=><option key={m.id} value={m.id}>{m.round_name}: {m.title}</option>)}</select><select value={slot} onChange={e=>setSlot(e.target.value as "team_a"|"team_b")}><option value="team_a">Advance into Team A slot</option><option value="team_b">Advance into Team B slot</option></select><button className="btn secondary" onClick={()=>onLink(match,nextId,slot)}>Save bracket link</button></div>}{match.winner_team&&<span className="badge owner-badge">Winner: {match.winner_team==="team_a"?match.team_a:match.team_b}</span>}</article>
}

export default function Home() {
  const db = supabase();

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [winners, setWinners] = useState<Winner[]>([]);
  const [winnerDrafts, setWinnerDrafts] = useState<Record<string, string>>({});
  const [winnerTeamDrafts, setWinnerTeamDrafts] = useState<Record<string, "team_a" | "team_b" | "">>({});
  const [news, setNews] = useState<News[]>([]);
  const [events, setEvents] = useState<ArenaEvent[]>([]);
  const [matches, setMatches] = useState<ArenaMatch[]>([]);
  const [players, setPlayers] = useState<ArenaPlayer[]>([]);
  const [gallery, setGallery] = useState<GalleryPhoto[]>([]);
  const [notices, setNotices] = useState<ArenaNotice[]>([]);
  const [admins, setAdmins] = useState<ArenaAdmin[]>([]);
  const [showNotices, setShowNotices] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [matchTitle, setMatchTitle] = useState("");
  const [matchSport, setMatchSport] = useState("Football Men");
  const [matchRound, setMatchRound] = useState("Quarter-final");
  const [matchTeamA, setMatchTeamA] = useState("");
  const [matchTeamB, setMatchTeamB] = useState("");
  const [matchDate, setMatchDate] = useState(getIndiaDate());
  const [matchVenue, setMatchVenue] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [playerTeam, setPlayerTeam] = useState("Vayu Vikings");
  const [playerSport, setPlayerSport] = useState("Football Men");
  const [playerClass, setPlayerClass] = useState("");
  const [playerStats, setPlayerStats] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoCaption, setPhotoCaption] = useState("");
  const [photoSport, setPhotoSport] = useState("Football Men");
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeBody, setNoticeBody] = useState("");
  const [adminUserId, setAdminUserId] = useState("");
  const [adminRole, setAdminRole] = useState("scorekeeper");
  const [user, setUser] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [page, setPage] = useState<"dashboard" | "news" | "winners" | "events" | "leaderboard" | "teams" | "competition" | "players" | "analytics" | "gallery" | "admins">("dashboard");
  const [winnerSearch, setWinnerSearch] = useState("");
  const [eventsFilter, setEventsFilter] = useState<"upcoming" | "today" | "all">("upcoming");
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(`${getIndiaDate()}T12:00:00+05:30`));
  const [calendarDate, setCalendarDate] = useState<string | null>(null);
  const [newsFilter, setNewsFilter] = useState("All");
  const [shareUrl, setShareUrl] = useState("");
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [clockNow, setClockNow] = useState(Date.now());

  const [editing, setEditing] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [teamAPointsInput, setTeamAPointsInput] = useState("");
  const [teamBPointsInput, setTeamBPointsInput] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const [newsTitle, setNewsTitle] = useState("");
  const [newsBody, setNewsBody] = useState("");
  const [newsCategory, setNewsCategory] = useState("Announcement");
  const [newsImages, setNewsImages] = useState<File[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);

  const [eventTitle, setEventTitle] = useState("");
  const [eventSport, setEventSport] = useState(SPORTS[0]);
  const [eventDate, setEventDate] = useState("");
  const [eventTime, setEventTime] = useState("09:00");
  const [eventVenue, setEventVenue] = useState("");

  const isOwner = !!user;
  const today = getIndiaDate();
  const todaysEvents = events.filter(event => event.event_date === today);
  const visibleEvents = events.filter(event => {
    if (eventsFilter === "today") return event.event_date === today;
    if (eventsFilter === "upcoming") return event.event_date >= today;
    return true;
  });
  const visibleWinners = SPORTS.filter(sport => {
    const entries = winners.filter(item => item.sport === sport);
    const searchable = `${sport} ${entries.map(item => `${item.winner_name || ""} ${item.winner_team === "team_a" ? tournament?.team_a || "" : item.winner_team === "team_b" ? tournament?.team_b || "" : ""}`).join(" ")}`;
    return searchable.toLowerCase().includes(winnerSearch.trim().toLowerCase());
  });
  const medalCount = (team: "team_a" | "team_b", medal: Medal) => winners.filter(item => item.winner_name?.trim() && item.winner_team === team && (item.medal_type || "gold") === medal).length;
  const goldA = medalCount("team_a", "gold");
  const goldB = medalCount("team_b", "gold");
  const silverA = medalCount("team_a", "silver");
  const silverB = medalCount("team_b", "silver");
  const bronzeA = medalCount("team_a", "bronze");
  const bronzeB = medalCount("team_b", "bronze");
  const totalMedalsA = goldA + silverA + bronzeA;
  const totalMedalsB = goldB + silverB + bronzeB;
  const pinnedNews = news.filter(item => item.is_pinned);
  const visibleNews = [...news].filter(item => newsFilter === "All" || (item.category || "Announcement") === newsFilter).sort((a,b) => Number(!!b.is_pinned)-Number(!!a.is_pinned) || new Date(b.created_at).getTime()-new Date(a.created_at).getTime());
  const nextEvent = events.filter(event => new Date(`${event.event_date}T${event.start_time}:00+05:30`).getTime() >= clockNow).sort((a,b) => `${a.event_date}T${a.start_time}`.localeCompare(`${b.event_date}T${b.start_time}`))[0];
  const countdownMs = nextEvent ? Math.max(0, new Date(`${nextEvent.event_date}T${nextEvent.start_time}:00+05:30`).getTime() - clockNow) : 0;
  const countdownDays = Math.floor(countdownMs / 86400000);
  const countdownHours = Math.floor((countdownMs % 86400000) / 3600000);
  const countdownMinutes = Math.floor((countdownMs % 3600000) / 60000);
  const monthStart = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
  const monthDays = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth()+1, 0).getDate();
  const monthOffset = (monthStart.getDay()+6)%7;
  const calendarCells = [...Array(monthOffset).fill(null), ...Array.from({length:monthDays},(_,i)=>`${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth()+1).padStart(2,"0")}-${String(i+1).padStart(2,"0")}`)];
  const calendarEvents = calendarDate ? events.filter(event => event.event_date === calendarDate) : [];
  const bonusA = tournament?.team_a_extra_points || 0;
  const bonusB = tournament?.team_b_extra_points || 0;
  // Leaderboard points are manual only. Winner records affect medal counts, not points.
  const pointsA = bonusA;
  const pointsB = bonusB;
  const medalStandings = [{name:tournament?.team_a || "Team 1",gold:goldA,silver:silverA,bronze:bronzeA,total:totalMedalsA,points:pointsA},{name:tournament?.team_b || "Team 2",gold:goldB,silver:silverB,bronze:bronzeB,total:totalMedalsB,points:pointsB}].sort((a,b)=>b.gold-a.gold || b.silver-a.silver || b.bronze-a.bronze);

  async function load() {
    const [
      { data: t, error: te },
      { data: w, error: we },
      { data: n, error: ne },
      { data: ev, error: ee },
      { data: mm }, { data: pp }, { data: gg }, { data: nn }, { data: aa },
      { data: { user: u } }
    ] = await Promise.all([
      db.from("tournaments").select("*").limit(1).single(),
      db.from("winners").select("*").order("sport"),
      db.from("arena_news").select("*").order("created_at", { ascending: false }),
      db.from("arena_events").select("*").order("event_date").order("start_time"),
      db.from("arena_matches").select("*").order("match_date"),
      db.from("arena_players").select("*").order("name"),
      db.from("arena_gallery").select("*").order("created_at", {ascending:false}),
      db.from("arena_notifications").select("*").order("created_at", {ascending:false}).limit(30),
      db.from("arena_admins").select("*").order("created_at"),
      db.auth.getUser()
    ]);

    if (te) setMessage(te.message);
    else setTournament(t);

    if (we) setMessage(we.message);
    else {
      setWinners(w || []);
      setWinnerDrafts(Object.fromEntries((w || []).map(item => [`${item.sport}|${item.medal_type || "gold"}`, item.winner_name])));
      setWinnerTeamDrafts(Object.fromEntries((w || []).map(item => [`${item.sport}|${item.medal_type || "gold"}`, item.winner_team || ""])));
    }

    if (ne) setMessage(ne.message);
    else setNews(n || []);

    if (ee) setMessage(ee.message); else setEvents(ev || []);
    setMatches(mm || []); setPlayers(pp || []); setGallery(gg || []); setNotices(nn || []); setAdmins(aa || []);
    setUser(u?.email || null);
  }

  useEffect(() => {
    setEventDate(getIndiaDate());
    setShareUrl(window.location.href);
    const clock = window.setInterval(() => setClockNow(Date.now()), 60000);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    const manifest = document.createElement("link"); manifest.rel = "manifest"; manifest.href = "/manifest.webmanifest"; document.head.appendChild(manifest);
    const onInstall = (event: Event) => { event.preventDefault(); setInstallPrompt(event); };
    window.addEventListener("beforeinstallprompt", onInstall);
    load();

    const channel = db
      .channel("arena-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "tournaments" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "winners" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "arena_news" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "arena_events" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "arena_matches" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "arena_players" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "arena_gallery" }, () => load())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "arena_notifications" }, (payload) => { load(); const notice = payload.new as ArenaNotice; if ("Notification" in window && Notification.permission === "granted") new Notification(notice.title, { body: notice.body }); })
      .subscribe();

    const { data: { subscription } } = db.auth.onAuthStateChange(() => load());

    return () => {
      db.removeChannel(channel);
      subscription.unsubscribe();
      window.removeEventListener("beforeinstallprompt", onInstall);
      window.clearInterval(clock);
      if (manifest.parentNode) manifest.parentNode.removeChild(manifest);
    };
  }, []);

  async function updateTournament(patch: Partial<Tournament>) {
    if (!tournament || !user) return;

    setBusy(true);
    setMessage("");

    const { error } = await db
      .from("tournaments")
      .update(patch)
      .eq("id", tournament.id);

    setMessage(error ? error.message : "Saved and synced for all viewers.");
    setBusy(false);
    load();
  }

  async function saveWinner(
    sport: string,
    id: string | undefined,
    winner_name: string,
    winner_team: "team_a" | "team_b" | "",
    medal_type: Medal
  ) {
    if (!user) return;

    const values = { winner_name: winner_name.trim(), winner_team: winner_team || null, medal_type };
    const result = id
      ? await db.from("winners").update(values).eq("id", id)
      : await db.from("winners").insert({ sport, ...values });

    setMessage(result.error ? result.error.message : "Winner and medal saved. Leaderboard updated.");
    load();
  }

  async function awardPoints(team: "team_a" | "team_b", points: number) {
    if (!user || !tournament || busy) return;
    if (!Number.isFinite(points) || points <= 0) {
      setMessage("Enter a points value greater than 0.");
      return;
    }

    if (team === "team_a") {
      await updateTournament({ team_a_extra_points: bonusA + points });
      setTeamAPointsInput("");
    } else {
      await updateTournament({ team_b_extra_points: bonusB + points });
      setTeamBPointsInput("");
    }
  }

  async function resetMatchDetails() {
    if (!user || !tournament || busy) return;
    const confirmed = confirm(
      "Reset tournament name, team names, match scores and bonus points to the original settings? Winner records, news and events will stay unchanged."
    );
    if (!confirmed) return;

    await updateTournament({
      name: "The Pearl Sports Fest 26-27",
      team_a: "Vayu Vikings",
      team_b: "Agni Strikers",
      score_a: 0,
      score_b: 0,
      team_a_extra_points: 0,
      team_b_extra_points: 0
    });
    setEditing(false);
  }

  async function publishNews(e: FormEvent) {
    e.preventDefault();
    if (!newsTitle.trim() || !newsBody.trim() || newsImages.length === 0) {
      setMessage("Please add a title, description and at least one image."); return;
    }
    if (newsImages.some(file => !file.type.startsWith("image/"))) { setMessage("Please select image files only."); return; }
    if (newsImages.some(file => file.size > 5 * 1024 * 1024)) { setMessage("Each image must be smaller than 5 MB."); return; }
    setBusy(true); setMessage("");
    const uploadedPaths: string[] = [];
    const imageUrls: string[] = [];
    for (const file of newsImages) {
      const extension = file.name.split(".").pop() || "jpg";
      const path = `${crypto.randomUUID()}.${extension}`;
      const { error } = await db.storage.from("arena-news").upload(path, file);
      if (error) {
        if (uploadedPaths.length) await db.storage.from("arena-news").remove(uploadedPaths);
        setMessage(error.message); setBusy(false); return;
      }
      uploadedPaths.push(path);
      imageUrls.push(db.storage.from("arena-news").getPublicUrl(path).data.publicUrl);
    }
    const { error: insertError } = await db.from("arena_news").insert({
      title: newsTitle.trim(), body: newsBody.trim(), image_url: imageUrls[0], image_urls: imageUrls, category: newsCategory, is_pinned: false
    });
    if (insertError) {
      await db.storage.from("arena-news").remove(uploadedPaths);
      setMessage(insertError.message);
    } else {
      setMessage("News published!"); setNewsTitle(""); setNewsBody(""); setNewsImages([]); setNewsCategory("Announcement");
      if (fileInput.current) fileInput.current.value = "";
      load();
    }
    setBusy(false);
  }

  async function deleteNews(item: News) {
    if (!user || !confirm("Delete this news post?")) return;

    const marker = "/arena-news/";
    const urls = item.image_urls?.length ? item.image_urls : [item.image_url];
    const paths = urls.map(url => {
      const index = url.indexOf(marker);
      return index >= 0 ? decodeURIComponent(url.substring(index + marker.length)) : "";
    }).filter(Boolean);
    if (paths.length) await db.storage.from("arena-news").remove(paths);

    const { error } = await db.from("arena_news").delete().eq("id", item.id);
    setMessage(error ? error.message : "News deleted.");
    load();
  }

  async function togglePin(item: News) {
    if (!user) return;
    const { error } = await db.from("arena_news").update({ is_pinned: !item.is_pinned }).eq("id", item.id);
    setMessage(error ? error.message : (item.is_pinned ? "Announcement unpinned." : "Announcement pinned to the top."));
    load();
  }

  async function addEvent(e: FormEvent) {
    e.preventDefault();

    if (!eventTitle.trim() || !eventDate || !eventTime || !eventVenue.trim()) {
      setMessage("Please fill in all event details.");
      return;
    }

    setBusy(true);

    const { error } = await db.from("arena_events").insert({
      title: eventTitle.trim(),
      sport: eventSport,
      event_date: eventDate,
      start_time: eventTime,
      venue: eventVenue.trim()
    });

    setMessage(error ? error.message : "Event added successfully.");
    if (!error) {
      setEventTitle("");
      setEventVenue("");
      setEventDate(getIndiaDate());
      setEventTime("09:00");
      load();
    }

    setBusy(false);
  }

  async function deleteEvent(id: string) {
    if (!user || !confirm("Delete this event?")) return;

    const { error } = await db.from("arena_events").delete().eq("id", id);
    setMessage(error ? error.message : "Event deleted.");
    load();
  }

  async function addMatch(e: FormEvent) {
    e.preventDefault(); if (!user || !matchTitle.trim() || !matchTeamA.trim() || !matchTeamB.trim()) return;
    setBusy(true);
    const {error}=await db.from("arena_matches").insert({title:matchTitle.trim(),sport:matchSport,round_name:matchRound,match_date:matchDate||null,venue:matchVenue.trim(),team_a:matchTeamA.trim(),team_b:matchTeamB.trim(),score_a:0,score_b:0,status:"Scheduled"});
    setMessage(error?.message || "Match added to the match centre."); if(!error){setMatchTitle("");setMatchTeamA("");setMatchTeamB("");setMatchVenue("");load();} setBusy(false);
  }

  async function linkMatch(match:ArenaMatch,nextId:string,slot:"team_a"|"team_b") { if(!user)return; const {error}=await db.from("arena_matches").update({next_match_id:nextId||null,next_slot:nextId?slot:null}).eq("id",match.id);setMessage(error?.message||"Bracket advancement link saved.");load(); }

  async function saveMatchScore(match:ArenaMatch, scoreA:number, scoreB:number, status:string) {
    if(!user || !Number.isFinite(scoreA) || !Number.isFinite(scoreB) || scoreA<0 || scoreB<0) return;
    const winner = status==="Completed" && scoreA!==scoreB ? (scoreA>scoreB?"team_a":"team_b") : null;
    const {error}=await db.from("arena_matches").update({score_a:scoreA,score_b:scoreB,status,winner_team:winner}).eq("id",match.id);
    if(error){setMessage(error.message);return;}
    if(winner && match.next_match_id && match.next_slot){
      const next=matches.find(m=>m.id===match.next_match_id);
      if(next){const patch=match.next_slot==="team_a"?{team_a:winner==="team_a"?match.team_a:match.team_b}:{team_b:winner==="team_a"?match.team_a:match.team_b}; await db.from("arena_matches").update(patch).eq("id",next.id);}
    }
    setMessage(winner?"Result saved. Winner advanced if a next-round match was linked.":"Match score updated.");load();
  }

  async function addPlayer(e:FormEvent){e.preventDefault();if(!user||!playerName.trim())return;const {error}=await db.from("arena_players").insert({name:playerName.trim(),team:playerTeam,sport:playerSport,class_label:playerClass.trim(),stats:playerStats.trim(),award:null});setMessage(error?.message||"Player profile added.");if(!error){setPlayerName("");setPlayerClass("");setPlayerStats("");load();}}
  async function awardPlayer(id:string){if(!user)return;const {error}=await db.from("arena_players").update({award:"Player of the Tournament"}).eq("id",id);setMessage(error?.message||"Player award updated.");load();}
  async function addPhoto(e:FormEvent){e.preventDefault();if(!user||!photoUrl.trim())return;const {error}=await db.from("arena_gallery").insert({image_url:photoUrl.trim(),caption:photoCaption.trim(),sport:photoSport});setMessage(error?.message||"Photo added to gallery.");if(!error){setPhotoUrl("");setPhotoCaption("");load();}}
  async function addNotice(e:FormEvent){e.preventDefault();if(!user||!noticeTitle.trim()||!noticeBody.trim())return;const {error}=await db.from("arena_notifications").insert({title:noticeTitle.trim(),body:noticeBody.trim(),category:"Tournament update"});setMessage(error?.message||"Notification published.");if(!error){setNoticeTitle("");setNoticeBody("");load();}}
  async function enableNotifications(){if(!("Notification" in window)){setMessage("This browser does not support desktop notifications.");return;}const permission=await Notification.requestPermission();setMessage(permission==="granted"?"Browser notifications enabled.":"Notification permission was not granted.");}
  async function addAdmin(e:FormEvent){e.preventDefault();if(!user||!adminUserId.trim())return;const {error}=await db.from("arena_admins").insert({user_id:adminUserId.trim(),role:adminRole});setMessage(error?.message||"Admin access added.");if(!error){setAdminUserId("");load();}}
  async function removeAdmin(id:string){if(!user||!confirm("Remove this admin access?"))return;const {error}=await db.from("arena_admins").delete().eq("id",id);setMessage(error?.message||"Admin access removed.");load();}
  function printCertificate(player:ArenaPlayer){const esc=(v:string)=>v.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]||c));const w=window.open("","_blank","width=900,height=650");if(!w){setMessage("Allow pop-ups to print certificates.");return;}w.document.write(`<html><head><title>ARENA Certificate</title><style>body{font-family:Georgia,serif;background:#f4f6fb;padding:50px;color:#172033}.certificate{border:12px double #2457e6;background:white;padding:65px;text-align:center;min-height:440px}h1{font-size:42px;color:#2457e6}h2{font-size:34px;margin:28px}p{font-size:18px}.small{letter-spacing:5px;font-size:13px}</style></head><body><div class="certificate"><div class="small">THE OFFICIAL TOURNAMENT HUB</div><h1>ARENA</h1><h2>Certificate of Achievement</h2><p>This certificate is proudly presented to</p><h2>${esc(player.name)}</h2><p>of ${esc(player.team)} for outstanding performance in ${esc(player.sport)}.</p><p><strong>${esc(player.award||"Tournament Participant")}</strong></p><p>${esc(tournament?.name||"Sports Championship")}</p></div><script>window.onload=()=>window.print()<\/script></body></html>`);w.document.close();}

  async function signIn(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");

    const { error } = await db.auth.signInWithPassword({ email, password });

    setMessage(error ? error.message : "Owner signed in.");
    if (!error) setShowAdmin(false);
    setBusy(false);
    setPassword("");
    load();
  }

  async function signOut() {
    await db.auth.signOut();
    setEditing(false);
    setMessage("Signed out.");
    load();
  }

  return (
    <main className={`app-layout ${darkMode ? "dark-mode" : ""}`}>
      <aside className="sidebar">
        <div className="sidebar-brand"><span className="brand-mark">🏆</span><span>ARENA</span></div>
        <div className="sidebar-caption">TOURNAMENT HUB</div>
        <nav className="nav" aria-label="Main navigation">
          <button className={page === "dashboard" ? "active" : ""} onClick={() => setPage("dashboard")}><span>⌂</span><span>Overview</span></button>
          <button className={page === "news" ? "active" : ""} onClick={() => setPage("news")}><span>📰</span><span>News</span></button>
          <button className={page === "winners" ? "active" : ""} onClick={() => setPage("winners")}><span>🏆</span><span>Winners</span></button>
          <button className={page === "events" ? "active" : ""} onClick={() => setPage("events")}><span>📅</span><span>Events</span></button>
          <button className={page === "leaderboard" ? "active" : ""} onClick={() => setPage("leaderboard")}><span>🥇</span><span>Leaderboard</span></button>
          <button className={page === "teams" ? "active" : ""} onClick={() => setPage("teams")}><span>🛡️</span><span>Teams</span></button>
          <button className={page === "competition" ? "active" : ""} onClick={() => setPage("competition")}><span>⚽</span><span>Matches</span></button>
          <button className={page === "players" ? "active" : ""} onClick={() => setPage("players")}><span>👟</span><span>Players</span></button>
          <button className={page === "analytics" ? "active" : ""} onClick={() => setPage("analytics")}><span>📊</span><span>Analytics</span></button>
          <button className={page === "gallery" ? "active" : ""} onClick={() => setPage("gallery")}><span>📸</span><span>Gallery</span></button>
          <button className={page === "admins" ? "active" : ""} onClick={() => setPage("admins")}><span>🧑‍💼</span><span>Admins</span></button>
        </nav>
        <div className="sidebar-bottom">
          <span className={`mode-dot ${isOwner ? "owner-dot" : ""}`} />
          <span>{isOwner ? "Owner mode" : "Public view"}</span>
          <button className="sidebar-settings" onClick={() => setShowAdmin(value => !value)} aria-label="Open owner settings" title="Owner settings">⚙</button>
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <div>
            <div className="eyebrow">THE OFFICIAL TOURNAMENT HUB</div>
            <h1>{tournament?.name || "Sports Championship"}</h1>
          </div>
          <div className="topbar-actions">
            <span className={`badge ${isOwner ? "owner-badge" : ""}`}>{isOwner ? "OWNER MODE" : "VIEWER MODE"}</span>
            <button className="btn secondary theme-toggle" onClick={()=>setDarkMode(v=>!v)} title="Toggle theme">{darkMode?"☀️":"🌙"}</button>
            <button className="btn secondary notice-toggle" onClick={()=>setShowNotices(v=>!v)} title="Notifications">🔔 {notices.length}</button>
            <button className="mobile-settings" type="button" onClick={() => setShowAdmin(value => !value)} aria-label="Open owner settings">⚙</button>
          </div>
        </header>



      {page === "dashboard" && !tournament && <div className="panel">Loading tournament dashboard...</div>}
      {page === "dashboard" && tournament && (
        <section className="stack">
          <div className="hero-panel">
            <div><div className="section-kicker">WELCOME TO THE ARENA</div><h2>{tournament.name}</h2><p>Every event. Every champion. Every point. All in one place.</p></div>
            <div className="hero-trophy">🏆</div>
          </div>
          <div className="dashboard-stats">
            <div className="panel mini-stat"><span>SPORT CATEGORIES</span><strong>{SPORTS.length}</strong></div>
            <div className="panel mini-stat"><span>GOLD MEDALS</span><strong>{goldA + goldB} 🥇</strong></div>
            <div className="panel mini-stat"><span>UPCOMING EVENTS</span><strong>{events.filter(event => event.event_date >= today).length}</strong></div>
            <div className="panel mini-stat"><span>NEWS UPDATES</span><strong>{news.length}</strong></div>
          </div>
          <div className="grid dashboard-grid">
            <div className="panel stack"><div className="row spread"><h3>Medal standings</h3><button className="text-button" onClick={() => setPage("leaderboard")}>Full table ↗</button></div>
              <div className="standings-row"><strong>{tournament.team_a}</strong><span>{goldA} 🥇 {silverA} 🥈 {bronzeA} 🥉</span></div>
              <div className="standings-row"><strong>{tournament.team_b}</strong><span>{goldB} 🥇 {silverB} 🥈 {bronzeB} 🥉</span></div>
            </div>
            <div className="panel stack"><div className="row spread"><h3>Next event</h3><button className="text-button" onClick={() => setPage("events")}>Schedule ↗</button></div>
              {nextEvent ? <><div className="countdown-date">{countdownDays} days · {countdownHours} hours · {countdownMinutes} minutes to go</div><h3>{nextEvent.title}</h3><p className="muted">{new Date(`${nextEvent.event_date}T12:00:00+05:30`).toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",timeZone:"Asia/Kolkata"})} · {formatTime(nextEvent.start_time)}</p><p className="muted">{nextEvent.sport} · {nextEvent.venue}</p></> : <p className="muted">No upcoming events have been scheduled.</p>}
            </div>
          </div>
          {pinnedNews.length > 0 && <div className="panel stack"><h3>📌 Important announcements</h3>{pinnedNews.map(item=><div className="standings-row" key={item.id}><strong>{item.title}</strong><span>{item.category || "Announcement"}</span></div>)}</div>}
          <div className="panel stack"><div className="row spread"><h3>Share ARENA</h3><span className="badge">SCAN TO OPEN</span></div><div className="share-layout"><img className="qr-image" src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(shareUrl || "https://example.com")}`} alt="QR code to open ARENA"/><div><p className="muted">Put this QR code on school noticeboards and event posters so students can open the tournament hub instantly.</p><button className="btn secondary" onClick={() => navigator.clipboard.writeText(shareUrl).then(()=>setMessage("ARENA link copied."))}>Copy ARENA link</button>{installPrompt && <button className="btn primary" onClick={async()=>{await installPrompt.prompt();setInstallPrompt(null);}}>＋ Install ARENA</button>}<p className="tiny-note">QR image is generated by a third-party QR service using this page URL.</p></div></div></div>
          <div className="panel stack"><div className="row spread"><h3>Latest headlines</h3><button className="text-button" onClick={() => setPage("news")}>All news ↗</button></div>{news.slice(0,3).map(item=><div className="standings-row" key={item.id}><strong>{item.title}</strong><span>{item.is_pinned ? "📌 Pinned" : item.category || "News"}</span></div>)}{news.length===0 && <p className="muted">No announcements yet.</p>}</div>
        </section>
      )}

      {page === "news" && (
        <section className="stack">
          <div>
            <div className="section-kicker">THE ARENA BULLETIN</div>
            <h2>Latest News</h2>
            <p className="muted">Stories, announcements and updates from across the tournament.</p>
          </div>

          {isOwner && (
            <form className="panel stack" onSubmit={publishNews}>
              <h3>Publish News</h3>
              <label>
                Headline
                <input value={newsTitle} onChange={e => setNewsTitle(e.target.value)} placeholder="Enter news headline" required />
              </label>
              <label>
                Short description
                <textarea value={newsBody} onChange={e => setNewsBody(e.target.value)} maxLength={300} rows={3} placeholder="Write your 2-line update..." required />
              </label>
              <label>
                Upload images (select multiple for a gallery)
                <input ref={fileInput} type="file" accept="image/*" multiple onChange={e => setNewsImages(Array.from(e.target.files || []))} required />
              </label>
              <label>News category<select value={newsCategory} onChange={e=>setNewsCategory(e.target.value)}><option>Announcement</option><option>Results</option><option>Fixtures</option><option>Highlights</option><option>School Update</option></select></label>
              <p className="muted">Up to 5 MB per image. Multiple images appear as a gallery.</p>
              <button className="btn primary" disabled={busy}>
                {busy ? "Publishing..." : "📤 Publish News"}
              </button>
            </form>
          )}

          <div className="filter-tabs"><button className={newsFilter === "All" ? "selected" : ""} onClick={()=>setNewsFilter("All")}>All</button>{["Announcement","Results","Fixtures","Highlights","School Update"].map(category=><button key={category} className={newsFilter===category?"selected":""} onClick={()=>setNewsFilter(category)}>{category}</button>)}</div>
          {visibleNews.length === 0 ? (
            <div className="panel empty-news">No news in this category yet.</div>
          ) : (
            <div className="news-grid">
              {visibleNews.map((item, index) => (
                <article className={`panel news-card ${index === 0 ? "featured-news" : ""}`} key={item.id}>
                  <div className="news-gallery">{(item.image_urls?.length ? item.image_urls : [item.image_url]).map((url, imageIndex)=><img className="news-image" key={url} src={url} alt={`${item.title} ${imageIndex+1}`} loading={index > 1 ? "lazy" : "eager"}/>)}</div>
                  <div className="news-content">
                    <div className="news-date">{item.is_pinned ? "📌 PINNED · " : ""}{item.category || "ANNOUNCEMENT"} · {new Date(item.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</div>
                    <h3>{item.title}</h3>
                    <p className="news-body">{item.body}</p>
                    {isOwner && <div className="row"><button className="btn secondary" onClick={() => togglePin(item)}>{item.is_pinned ? "Unpin" : "📌 Pin announcement"}</button><button className="btn danger" onClick={() => deleteNews(item)}>Delete News</button></div>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {page === "winners" && (
        <section className="stack">
          <div>
            <div className="section-kicker">CHAMPIONS DIRECTORY</div>
            <h2>Winners Hall</h2>
            <p className="muted">Search by sport, player or winning team.</p>
            <input className="search-input" type="search" value={winnerSearch} onChange={e => setWinnerSearch(e.target.value)} placeholder="⌕  Search winners or sports..." aria-label="Search winners" />
            <div className="results-line">Showing {visibleWinners.length} of {SPORTS.length} categories</div>
          </div>

          {visibleWinners.map(sport => {
            const medals: Medal[] = ["gold", "silver", "bronze"];
            return (
              <div className="panel sport-winner-card" key={sport}>
                <div className="sport-winner-heading"><span className="emoji">🏅</span><strong>{sport}</strong></div>
                <div className="medal-entry-grid">
                  {medals.map(medal => {
                    const entry = winners.find(item => item.sport === sport && (item.medal_type || "gold") === medal);
                    const key = `${sport}|${medal}`;
                    const medalLabel = medal === "gold" ? "🥇 Gold" : medal === "silver" ? "🥈 Silver" : "🥉 Bronze";
                    return <div className="medal-entry" key={medal}>
                      <strong>{medalLabel}</strong>
                      {isOwner ? <div className="stack">
                        <input aria-label={`${sport} ${medal} winner`} value={winnerDrafts[key] ?? ""} placeholder="Winner's name" onChange={e=>setWinnerDrafts(old=>({...old,[key]:e.target.value}))}/>
                        <select aria-label={`${sport} ${medal} winning team`} value={winnerTeamDrafts[key] ?? ""} onChange={e=>setWinnerTeamDrafts(old=>({...old,[key]:e.target.value as "team_a"|"team_b"|""}))}>
                          <option value="">Select team</option><option value="team_a">{tournament?.team_a || "Team 1"}</option><option value="team_b">{tournament?.team_b || "Team 2"}</option>
                        </select>
                        <button className="btn primary" disabled={busy} onClick={()=>saveWinner(sport,entry?.id,winnerDrafts[key] ?? "",winnerTeamDrafts[key] ?? "",medal)}>Save {medal}</button>
                      </div> : <div className="muted">{entry?.winner_name || "Not announced"}{entry?.winner_team ? ` · ${entry.winner_team === "team_a" ? tournament?.team_a : tournament?.team_b}` : ""}</div>}
                    </div>;
                  })}
                </div>
              </div>
            );
          })}
          {visibleWinners.length === 0 && <div className="panel empty-state">No matching sports or winners. Try another search.</div>}
        </section>
      )}

      {page === "events" && (
        <section className="stack">
          <div>
            <div className="section-kicker">FIXTURES & ACTIVITIES</div>
            <h2>Event Schedule</h2>
            <p className="muted">
              {new Date(`${today}T12:00:00+05:30`).toLocaleDateString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric"
              })}
              {" · India time"}
            </p>
          </div>

          <div className="event-summary-grid">
            <div className="panel mini-stat"><strong>{todaysEvents.length}</strong><span>Today</span></div>
            <div className="panel mini-stat"><strong>{events.filter(event => event.event_date >= today).length}</strong><span>Upcoming</span></div>
            <div className="panel mini-stat"><strong>{events.length}</strong><span>Total events</span></div>
          </div>

          {isOwner && (
            <form className="panel stack event-form" onSubmit={addEvent}>
              <h3>＋ Add an event</h3>
              <label>
                Event name
                <input value={eventTitle} onChange={e => setEventTitle(e.target.value)} placeholder="Enter event name" required />
              </label>
              <label>
                Sport
                <select value={eventSport} onChange={e => setEventSport(e.target.value)}>
                  {SPORTS.map(sport => <option key={sport} value={sport}>{sport}</option>)}
                </select>
              </label>
              <div className="form-grid">
                <label>
                  Date
                  <input type="date" value={eventDate} onChange={e => setEventDate(e.target.value)} required />
                </label>
                <label>
                  Start time
                  <input type="time" value={eventTime} onChange={e => setEventTime(e.target.value)} required />
                </label>
              </div>
              <label>
                Venue
                <input value={eventVenue} onChange={e => setEventVenue(e.target.value)} placeholder="Enter venue" required />
              </label>
              <button className="btn primary" disabled={busy}>
                {busy ? "Adding..." : "＋ Add Event"}
              </button>
            </form>
          )}

          <div className="panel stack calendar-panel"><div className="row spread"><button className="btn secondary" onClick={()=>setCalendarMonth(new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()-1,1))}>←</button><h3>{calendarMonth.toLocaleDateString("en-IN",{month:"long",year:"numeric"})}</h3><button className="btn secondary" onClick={()=>setCalendarMonth(new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,1))}>→</button></div><div className="calendar-grid">{"Mon Tue Wed Thu Fri Sat Sun".split(" ").map(day=><span className="calendar-weekday" key={day}>{day}</span>)}{calendarCells.map((date,index)=>date?<button key={date} className={`calendar-day ${calendarDate===date?"chosen":""} ${date===today?"today":""} ${events.some(event=>event.event_date===date)?"has-event":""}`} onClick={()=>setCalendarDate(calendarDate===date?null:date)}><span>{Number(date.slice(-2))}</span>{events.some(event=>event.event_date===date)&&<i/>}</button>:<span key={`blank-${index}`} />)}</div>{calendarDate&&<div className="calendar-selected"><strong>{new Date(`${calendarDate}T12:00:00+05:30`).toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",timeZone:"Asia/Kolkata"})}</strong><button className="text-button" onClick={()=>setCalendarDate(null)}>Clear date</button>{calendarEvents.length?calendarEvents.map(event=><p key={event.id}>{formatTime(event.start_time)} · {event.title} · {event.venue}</p>):<p className="muted">No events on this date.</p>}</div>}</div>

          <div className="filter-tabs" role="group" aria-label="Filter events">
            <button className={eventsFilter === "upcoming" ? "selected" : ""} onClick={() => setEventsFilter("upcoming")}>Upcoming</button>
            <button className={eventsFilter === "today" ? "selected" : ""} onClick={() => setEventsFilter("today")}>Today</button>
            <button className={eventsFilter === "all" ? "selected" : ""} onClick={() => setEventsFilter("all")}>All events</button>
          </div>
          {visibleEvents.length === 0 ? (
            <div className="panel empty-state">{eventsFilter === "today" ? "No events scheduled for today." : "No upcoming events scheduled."}</div>
          ) : (
            <div className="event-list">
              {visibleEvents.map(event => (
                <div className="panel event-card" key={event.id}>
                  <div className="event-date-tile">
                    <strong>{new Date(`${event.event_date}T12:00:00+05:30`).toLocaleDateString("en-IN", { day: "2-digit", timeZone: "Asia/Kolkata" })}</strong>
                    <span>{new Date(`${event.event_date}T12:00:00+05:30`).toLocaleDateString("en-IN", { month: "short", timeZone: "Asia/Kolkata" })}</span>
                  </div>
                  <div className="event-details">
                    <div className="event-meta"><span>{event.event_date === today ? "TODAY" : event.event_date < today ? "COMPLETED" : "UPCOMING"}</span><span>{formatTime(event.start_time)}</span></div>
                    <h3>{event.title}</h3>
                    <p className="muted">{event.sport}</p>
                    <p className="event-venue">📍 {event.venue}</p><a className="text-button" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.venue)}`}>Get directions ↗</a>
                  </div>
                  <a className="btn secondary calendar-link" target="_blank" rel="noreferrer" href={`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(event.title)}&dates=${event.event_date.replaceAll("-","")}T${event.start_time.replace(":","")}00/${event.event_date.replaceAll("-","")}T${oneHourLater(event.start_time)}&ctz=Asia%2FKolkata&details=${encodeURIComponent(`${event.sport} · ${event.venue}`)}&location=${encodeURIComponent(event.venue)}`}>＋ Calendar</a>
                  {isOwner && <button className="btn danger" onClick={() => deleteEvent(event.id)} aria-label={`Delete ${event.title}`}>Delete</button>}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {page === "leaderboard" && (
        <section className="stack">
          <div>
            <h2>🥇 ARENA Leaderboard</h2>
            <p className="muted">Gold, silver and bronze medals are counted from the Winners page. Points are still entered manually.</p>
          </div>

          {!tournament ? (
            <div className="panel">Loading leaderboard...</div>
          ) : (
            <>
              <div className="panel stack"><h3>Official medal table</h3><div className="table-wrap"><table className="medal-table"><thead><tr><th>Rank</th><th>Team</th><th>🥇</th><th>🥈</th><th>🥉</th><th>Total</th></tr></thead><tbody>{medalStandings.map((team,index)=><tr key={team.name}><td>{index+1}</td><td><strong>{team.name}</strong></td><td>{team.gold}</td><td>{team.silver}</td><td>{team.bronze}</td><td><strong>{team.total}</strong></td></tr>)}</tbody></table></div><p className="tiny-note">Rankings use gold, then silver, then bronze as tie-breakers.</p></div>
              <div className="grid">
                <div className="panel team">
                  <h3>{tournament.team_a}</h3>
                  <div className="medal-line"><span>{goldA} 🥇</span><span>{silverA} 🥈</span><span>{bronzeA} 🥉</span></div>
                  <p className="muted">{totalMedalsA} total medals</p>
                  <div className="score">{pointsA}</div>
                  <p className="muted">Total points</p>
                  {isOwner && (
                    <div className="stack">
                      <p><strong>Add any number of points</strong></p>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        value={teamAPointsInput}
                        onChange={e => setTeamAPointsInput(e.target.value)}
                        placeholder="e.g. 7.5"
                        aria-label={`Points to add to ${tournament.team_a}`}
                      />
                      <button className="btn primary" disabled={busy || !teamAPointsInput.trim()} onClick={() => awardPoints("team_a", Number(teamAPointsInput))}>
                        Add points
                      </button>
                    </div>
                  )}
                </div>

                <div className="panel team">
                  <h3>{tournament.team_b}</h3>
                  <div className="medal-line"><span>{goldB} 🥇</span><span>{silverB} 🥈</span><span>{bronzeB} 🥉</span></div>
                  <p className="muted">{totalMedalsB} total medals</p>
                  <div className="score">{pointsB}</div>
                  <p className="muted">Total points</p>
                  {isOwner && (
                    <div className="stack">
                      <p><strong>Add any number of points</strong></p>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        value={teamBPointsInput}
                        onChange={e => setTeamBPointsInput(e.target.value)}
                        placeholder="e.g. 7.5"
                        aria-label={`Points to add to ${tournament.team_b}`}
                      />
                      <button className="btn primary" disabled={busy || !teamBPointsInput.trim()} onClick={() => awardPoints("team_b", Number(teamBPointsInput))}>
                        Add points
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="panel status">
                <div className="muted">CURRENT LEADER</div>
                <strong>
                  {pointsA === pointsB
                    ? "TIED"
                    : pointsA > pointsB
                    ? tournament.team_a
                    : tournament.team_b}
                </strong>
                <p className="muted">
                  Total medals: {totalMedalsA}–{totalMedalsB} · Gold: {goldA}–{goldB} · Points: {bonusA}–{bonusB}
                </p>
              </div>

              {isOwner && (
                <p className="muted">
                  Points are added to the selected team's total and saved automatically. Gold medals are not converted into points.
                </p>
              )}
            </>
          )}
        </section>
      )}

      {page === "teams" && tournament && (
        <section className="stack"><div><div className="section-kicker">MEET THE COMPETITORS</div><h2>Team profiles</h2><p className="muted">Team performance across the tournament.</p></div>
          <div className="grid">{([{key:"team_a" as const,name:tournament.team_a,gold:goldA,silver:silverA,bronze:bronzeA,total:totalMedalsA,points:pointsA,accent:"blue"},{key:"team_b" as const,name:tournament.team_b,gold:goldB,silver:silverB,bronze:bronzeB,total:totalMedalsB,points:pointsB,accent:"red"}]).map(team=><article className={`panel team-profile ${team.accent}`} key={team.key}><div className="team-crest">{team.key==="team_a"?"🛡️":"🔥"}</div><div className="section-kicker">OFFICIAL TEAM</div><h3>{team.name}</h3><div className="team-total">{team.total}</div><p className="muted">Total medals</p><div className="medal-line"><span>{team.gold} 🥇</span><span>{team.silver} 🥈</span><span>{team.bronze} 🥉</span></div><div className="team-profile-footer"><span>Manual points</span><strong>{team.points}</strong></div><div className="team-profile-footer"><span>Events won</span><strong>{winners.filter(w=>w.winner_name?.trim()&&w.winner_team===team.key).length}</strong></div></article>)}</div>
          <div className="panel stack"><h3>Recent team victories</h3>{winners.filter(w=>w.winner_name?.trim()).map(w=><div className="standings-row" key={w.id}><strong>{w.winner_name}</strong><span>{w.sport} · {w.medal_type==="silver"?"🥈":w.medal_type==="bronze"?"🥉":"🥇"} · {w.winner_team==="team_a"?tournament.team_a:tournament.team_b}</span></div>)}{winners.filter(w=>w.winner_name?.trim()).length===0&&<p className="muted">No winners recorded yet.</p>}</div>
        </section>
      )}


      {page === "competition" && <section className="stack">
        <div><div className="section-kicker">LIVE COMPETITION</div><h2>Match Centre & Tournament Brackets</h2><p className="muted">Follow every fixture, update scores and connect a winner to their next-round match.</p></div>
        {isOwner && <form className="panel stack" onSubmit={addMatch}><h3>＋ Add a match</h3><div className="form-grid"><label>Match title<input value={matchTitle} onChange={e=>setMatchTitle(e.target.value)} placeholder="e.g. Vikings vs Strikers" required/></label><label>Sport<select value={matchSport} onChange={e=>setMatchSport(e.target.value)}>{SPORTS.map(x=><option key={x}>{x}</option>)}</select></label><label>Round<select value={matchRound} onChange={e=>setMatchRound(e.target.value)}>{["Group stage","Round of 16","Quarter-final","Semi-final","Final","Friendly"].map(x=><option key={x}>{x}</option>)}</select></label><label>Date<input type="date" value={matchDate} onChange={e=>setMatchDate(e.target.value)}/></label><label>Team A<input value={matchTeamA} onChange={e=>setMatchTeamA(e.target.value)} required/></label><label>Team B<input value={matchTeamB} onChange={e=>setMatchTeamB(e.target.value)} required/></label><label className="full-span">Venue<input value={matchVenue} onChange={e=>setMatchVenue(e.target.value)} placeholder="Sports ground / court"/></label></div><button className="btn primary" disabled={busy}>Add fixture</button></form>}
        <div className="stack">{matches.length===0?<div className="panel empty-state">No fixtures yet. Owners can add the first match above.</div>:matches.map(m=><MatchCard key={m.id} match={m} matches={matches} isOwner={isOwner} onSave={saveMatchScore} onLink={linkMatch}/>)}</div>
        <div className="panel stack"><h3>Knockout bracket overview</h3><div className="bracket-grid">{["Quarter-final","Semi-final","Final"].map(round=><div className="bracket-round" key={round}><strong>{round}</strong>{matches.filter(m=>m.round_name===round).map(m=><div className="bracket-match" key={m.id}><span>{m.team_a||"TBD"} <b>{m.score_a}</b></span><span>{m.team_b||"TBD"} <b>{m.score_b}</b></span><small>{m.status}</small></div>)}</div>)}</div><p className="tiny-note">To automate advancement, connect a match's next-match destination in the database fields next_match_id and next_slot. Score entry will then advance its winner.</p></div>
      </section>}

      {page === "players" && <section className="stack"><div><div className="section-kicker">ATHLETE SPOTLIGHT</div><h2>Players & Awards</h2><p className="muted">Build player profiles, track achievements and print certificates.</p></div>
        {isOwner && <form className="panel stack" onSubmit={addPlayer}><h3>Add player profile</h3><div className="form-grid"><label>Player name<input value={playerName} onChange={e=>setPlayerName(e.target.value)} required/></label><label>Team<input value={playerTeam} onChange={e=>setPlayerTeam(e.target.value)}/></label><label>Sport<select value={playerSport} onChange={e=>setPlayerSport(e.target.value)}>{SPORTS.map(x=><option key={x}>{x}</option>)}</select></label><label>Class / age group<input value={playerClass} onChange={e=>setPlayerClass(e.target.value)} placeholder="e.g. 8A / Under 14"/></label><label className="full-span">Achievements / stats<textarea value={playerStats} onChange={e=>setPlayerStats(e.target.value)} placeholder="Goals, records, personal bests..."/></label></div><button className="btn primary">Save player</button></form>}
        <div className="grid">{players.map(p=><article className="panel player-card" key={p.id}><div className="player-avatar">👤</div><div className="section-kicker">{p.sport}</div><h3>{p.name}</h3><p className="muted">{p.team} {p.class_label?`· ${p.class_label}`:""}</p><p>{p.stats||"No statistics added yet."}</p>{p.award&&<span className="badge owner-badge">🏅 {p.award}</span>}<div className="row wrap">{isOwner&&<button className="btn secondary" onClick={()=>awardPlayer(p.id)}>Player of the Tournament</button>}<button className="btn primary" onClick={()=>printCertificate(p)}>Print certificate</button></div></article>)}</div>{players.length===0&&<div className="panel empty-state">No player profiles yet.</div>}
      </section>}

      {page === "analytics" && <section className="stack"><div><div className="section-kicker">TOURNAMENT INSIGHTS</div><h2>Analytics & Performance</h2><p className="muted">A live summary of participation, medals, fixtures and activity.</p></div><div className="dashboard-stats"><div className="panel mini-stat"><span>PLAYER PROFILES</span><strong>{players.length}</strong></div><div className="panel mini-stat"><span>MATCHES</span><strong>{matches.length}</strong></div><div className="panel mini-stat"><span>COMPLETED</span><strong>{matches.filter(m=>m.status==="Completed").length}</strong></div><div className="panel mini-stat"><span>GALLERY PHOTOS</span><strong>{gallery.length}</strong></div></div><div className="grid"><div className="panel stack"><h3>Medal comparison</h3>{[{name:tournament?.team_a||"Team A",g:goldA,s:silverA,b:bronzeA},{name:tournament?.team_b||"Team B",g:goldB,s:silverB,b:bronzeB}].map(t=><div key={t.name} className="analytics-row"><strong>{t.name}</strong><div className="bar-track"><i style={{width:`${Math.max(2,(t.g/(Math.max(1,goldA,goldB)))*100)}%`}}/></div><span>{t.g} 🥇</span><span>{t.s} 🥈</span><span>{t.b} 🥉</span></div>)}</div><div className="panel stack"><h3>Sport participation</h3>{SPORTS.map(sport=>{const count=players.filter(p=>p.sport===sport).length+matches.filter(m=>m.sport===sport).length;return count>0?<div className="analytics-row" key={sport}><strong>{sport}</strong><div className="bar-track"><i style={{width:`${Math.max(3,Math.min(100,count*12))}%`}}/></div><span>{count}</span></div>:null})}{players.length===0&&matches.length===0&&<p className="muted">Add players and fixtures to populate sport analytics.</p>}</div></div></section>}

      {page === "gallery" && <section className="stack"><div><div className="section-kicker">MOMENTS THAT MATTER</div><h2>ARENA Photo Gallery</h2><p className="muted">Share match highlights, celebrations and award ceremonies.</p></div>{isOwner&&<form className="panel stack" onSubmit={addPhoto}><h3>Add a photo</h3><label>Public image URL<input type="url" value={photoUrl} onChange={e=>setPhotoUrl(e.target.value)} placeholder="https://..." required/></label><label>Caption<input value={photoCaption} onChange={e=>setPhotoCaption(e.target.value)} placeholder="Describe the moment"/></label><label>Sport<select value={photoSport} onChange={e=>setPhotoSport(e.target.value)}>{SPORTS.map(x=><option key={x}>{x}</option>)}</select></label><button className="btn primary">Add to gallery</button><p className="tiny-note">Use a publicly accessible image URL. The image itself remains hosted by its source.</p></form>}<div className="gallery-grid">{gallery.map(photo=><article className="panel gallery-card" key={photo.id}><img src={photo.image_url} alt={photo.caption||"ARENA tournament moment"} loading="lazy"/><div className="gallery-caption"><strong>{photo.caption||photo.sport}</strong><span>{photo.sport}</span></div></article>)}</div>{gallery.length===0&&<div className="panel empty-state">The gallery is waiting for its first highlight.</div>}</section>}

      {page === "admins" && <section className="stack"><div><div className="section-kicker">TEAM OPERATIONS</div><h2>Admin Access</h2><p className="muted">Add trusted staff accounts by their Supabase Auth user UUID. Roles help organise responsibilities.</p></div>{isOwner&&<form className="panel stack" onSubmit={addAdmin}><h3>Grant admin access</h3><label>Supabase Auth user UUID<input value={adminUserId} onChange={e=>setAdminUserId(e.target.value)} placeholder="Paste the user's Auth UID" required/></label><label>Role<select value={adminRole} onChange={e=>setAdminRole(e.target.value)}><option value="scorekeeper">Scorekeeper</option><option value="news_editor">News editor</option><option value="event_manager">Event manager</option><option value="administrator">Administrator</option></select></label><button className="btn primary">Add admin</button><p className="tiny-note">Only a master owner should grant access. The database policies still enforce permissions.</p></form>}<div className="panel stack"><h3>Registered admins</h3>{admins.map(a=><div className="standings-row" key={a.id}><strong>{a.user_id}</strong><span>{a.role}{isOwner&&<button className="text-button" onClick={()=>removeAdmin(a.id)}>Remove</button>}</span></div>)}{admins.length===0&&<p className="muted">No additional admins have been added.</p>}</div></section>}

      {showNotices && <section className="panel notice-panel stack"><div className="row spread"><h3>🔔 Tournament updates</h3><button className="btn secondary" onClick={()=>setShowNotices(false)}>Close</button></div><button className="btn secondary" onClick={enableNotifications}>Enable browser notifications</button>{isOwner&&<form className="stack" onSubmit={addNotice}><label>Announcement title<input value={noticeTitle} onChange={e=>setNoticeTitle(e.target.value)} required/></label><label>Message<textarea value={noticeBody} onChange={e=>setNoticeBody(e.target.value)} required/></label><button className="btn primary">Publish update</button></form>}{notices.map(n=><div className="notice-item" key={n.id}><strong>{n.title}</strong><p>{n.body}</p><small>{new Date(n.created_at).toLocaleString("en-IN")}</small></div>)}{notices.length===0&&<p className="muted">No updates yet.</p>}</section>}

      {showAdmin && (
        <section
          className="panel admin stack"
          style={{
            position: "fixed",
            top: 64,
            right: 14,
            zIndex: 1000,
            width: "min(360px, calc(100vw - 28px))",
            maxHeight: "calc(100vh - 82px)",
            overflowY: "auto",
            boxShadow: "0 12px 36px rgba(0,0,0,0.28)"
          }}
        >
          <div className="row">
            <strong>⚙️ Owner Settings</strong>
            <button type="button" className="btn secondary" onClick={() => setShowAdmin(false)}>✕</button>
          </div>

          {!isOwner ? (
            <form onSubmit={signIn} className="stack">
              <p className="muted">Owner login. Viewers do not need an account.</p>
              <label>
                Owner email
                <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="owner@example.com" />
              </label>
              <label>
                Password
                <input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Your owner password" />
              </label>
              <button className="btn primary" disabled={busy}>
                {busy ? "Signing in..." : "🔐 Owner Login"}
              </button>
            </form>
          ) : (
            <div className="stack">
              <span className="badge">EDITING ENABLED</span>
              <button className="btn secondary" onClick={() => setEditing(!editing)}>
                {editing ? "Close match editor" : "Edit match details"}
              </button>

              {editing && tournament && (
                <div className="panel stack">
                  <label>
                    Tournament name
                    <input defaultValue={tournament.name} id="eventName" />
                  </label>
                  <div className="row">
                    <label>
                      Team 1
                      <input defaultValue={tournament.team_a} id="teamA" />
                    </label>
                    <label>
                      Team 2
                      <input defaultValue={tournament.team_b} id="teamB" />
                    </label>
                  </div>
                  <button
                    className="btn primary"
                    disabled={busy}
                    onClick={() => updateTournament({
                      name: (document.getElementById("eventName") as HTMLInputElement).value,
                      team_a: (document.getElementById("teamA") as HTMLInputElement).value,
                      team_b: (document.getElementById("teamB") as HTMLInputElement).value
                    })}
                  >
                    Save match details
                  </button>
                </div>
              )}

              <button className="btn danger" disabled={busy} onClick={resetMatchDetails}>
                ↻ Reset Match Details
              </button>
              <button className="btn secondary" onClick={async () => {
                await signOut();
                setShowAdmin(false);
              }}>Log out</button>
            </div>
          )}
        </section>
      )}

      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=Manrope:wght@500;600;700;800&display=swap');
        :root { color-scheme: light; --ink:#172033; --muted:#748096; --line:#e7ebf2; --blue:#2457e6; --red:#ef4444; --surface:#ffffff; }
        * { box-sizing:border-box; }
        html { scroll-behavior:smooth; background:#f4f6fb; }
        body { margin:0; background:radial-gradient(circle at 85% 0%, #e9efff 0, transparent 28rem), #f4f6fb; color:var(--ink); font-family:'DM Sans',sans-serif; }
        button,input,select,textarea { font:inherit; }
        button { cursor:pointer; touch-action:manipulation; }
        .app-layout { min-height:100vh; }
        .sidebar { position:fixed; inset:0 auto 0 0; z-index:50; width:248px; display:flex; flex-direction:column; padding:28px 18px 18px; color:#fff; background:linear-gradient(165deg,#111c3d 0%,#172c61 58%,#183c83 100%); box-shadow:8px 0 35px rgba(20,37,80,.10); }
        .sidebar-brand { display:flex; align-items:center; gap:11px; padding:0 12px; font:800 1.45rem 'Manrope',sans-serif; letter-spacing:.04em; }
        .brand-mark { display:grid; place-items:center; width:40px; height:40px; border-radius:14px; background:linear-gradient(135deg,#ffdb70,#ff9f43); box-shadow:0 8px 20px #ffb64b33; }
        .sidebar-caption { margin:8px 0 34px 63px; color:#9eafd8; font-size:.62rem; font-weight:800; letter-spacing:.16em; }
        .nav { display:flex; flex-direction:column; gap:8px; }
        .nav button { display:flex; align-items:center; gap:14px; width:100%; min-height:52px; padding:0 15px; border:1px solid transparent; border-radius:14px; color:#c7d2ed; background:transparent; text-align:left; font-weight:600; transition:background .18s ease,color .18s ease,transform .18s ease; }
        .nav button span:first-child { width:25px; font-size:1.1rem; text-align:center; }
        .nav button:hover { background:#ffffff12; color:#fff; transform:translateX(2px); }
        .nav button.active { color:#fff; background:linear-gradient(100deg,#2e61ed,#4777f5); box-shadow:0 9px 22px #1748c755; }
        .sidebar-bottom { display:flex; align-items:center; gap:9px; margin-top:auto; padding:14px 10px 4px; color:#b8c6e5; font-size:.8rem; border-top:1px solid #ffffff1b; }
        .mode-dot { width:8px; height:8px; border-radius:50%; background:#9aa8c6; box-shadow:0 0 0 4px #ffffff12; }
        .owner-dot { background:#43d69a; }
        .sidebar-settings { margin-left:auto; width:36px; height:36px; border:1px solid #ffffff25; border-radius:11px; color:white; background:#ffffff12; font-size:1.1rem; }
        .main-column { min-height:100vh; margin-left:248px; padding:34px clamp(22px,4vw,58px) 36px; }
        .topbar { display:flex; align-items:center; justify-content:space-between; gap:20px; max-width:1320px; margin:0 auto 34px; padding:4px 0 24px; border-bottom:1px solid #e2e7f0; }
        .topbar h1 { margin:5px 0 0; font:800 clamp(1.35rem,2.6vw,2.15rem)/1.2 'Manrope',sans-serif; letter-spacing:-.045em; }
        .topbar-actions { display:flex; align-items:center; gap:9px; }
        .mobile-settings { display:none; width:38px; height:38px; border:1px solid #e0e6f0; border-radius:12px; color:#23365f; background:#fff; font-size:1.1rem; }
        .eyebrow,.section-kicker { color:#5973ac; font-size:.68rem; font-weight:800; letter-spacing:.16em; }
        .badge { display:inline-flex; align-items:center; justify-content:center; padding:7px 11px; border:1px solid #e3e9f4; border-radius:999px; color:#5c6880; background:#fff; font-size:.68rem; font-weight:800; letter-spacing:.06em; white-space:nowrap; }
        .owner-badge { border-color:#bcebd8; color:#16835b; background:#eafff5; }
        .shell { width:100%; max-width:1320px; margin:0 auto; }
        .stack { display:flex; flex-direction:column; gap:16px; }
        section > div:first-child h2 { margin:7px 0 5px; font:800 clamp(1.55rem,3vw,2rem)/1.2 'Manrope',sans-serif; letter-spacing:-.04em; }
        .muted { color:var(--muted); }
        .panel { min-width:0; padding:20px; border:1px solid rgba(226,232,242,.9); border-radius:20px; background:rgba(255,255,255,.92); box-shadow:0 8px 28px rgba(27,45,87,.045); }
        .grid,.news-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:18px; }
        .form-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; }
        label { display:flex; flex-direction:column; gap:7px; color:#45516a; font-size:.86rem; font-weight:700; }
        input,select,textarea { width:100%; min-width:0; max-width:100%; min-height:46px; padding:11px 13px; border:1px solid #dfe5ef; border-radius:12px; outline:none; color:var(--ink); background:#fbfcff; transition:border-color .15s,box-shadow .15s; }
        input:focus,select:focus,textarea:focus { border-color:#6b8df2; box-shadow:0 0 0 3px #3264ed18; }
        textarea { min-height:105px; resize:vertical; }
        .btn { min-height:43px; padding:10px 15px; border:0; border-radius:12px; font-weight:800; }
        .btn.primary { color:#fff; background:linear-gradient(100deg,#2457e6,#4778f5); box-shadow:0 6px 15px #2457e626; }
        .btn.secondary { color:#30415f; background:#edf1f8; }
        .btn.danger { color:#b42335; background:#fff0f1; }
        .news-card { overflow:hidden; padding:0; }
        .news-image { display:block; width:100%; height:220px; object-fit:cover; background:#e9edf5; }
        .news-content { padding:19px 20px 21px; }
        .news-date { color:#71809a; font-size:.74rem; font-weight:700; letter-spacing:.04em; text-transform:uppercase; }
        .news-content h3 { margin:9px 0; font:800 1.15rem/1.3 'Manrope',sans-serif; }
        .news-body { color:#5d6880; line-height:1.65; white-space:pre-wrap; }
        .featured-news { grid-column:1/-1; display:grid; grid-template-columns:minmax(0,1.15fr) minmax(260px,.85fr); }
        .featured-news .news-image { height:100%; min-height:300px; max-height:390px; }
        .featured-news .news-content { align-self:center; padding:clamp(22px,3vw,40px); }
        .featured-news .news-content h3 { font-size:clamp(1.4rem,2.3vw,2rem); }
        .winner,.event-card { display:flex; align-items:center; gap:15px; min-width:0; }
        .winner-main,.event-details { min-width:0; flex:1; }
        .winner-main > strong { display:block; margin-bottom:9px; font-weight:800; }
        .winner .stack { gap:9px; }
        .emoji { display:grid; place-items:center; flex:0 0 42px; width:42px; height:42px; border-radius:13px; background:#fff6df; font-size:1.25rem; }
        .search-input { max-width:520px; margin-top:8px; background:#fff; }
        .results-line { color:#8290a5; font-size:.78rem; }
        .empty-state { padding:30px; color:#78849a; text-align:center; }
        .event-summary-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; }
        .mini-stat { display:flex; flex-direction:column; gap:4px; padding:16px 18px; }
        .mini-stat strong { color:#244fbd; font:800 1.65rem 'Manrope',sans-serif; }
        .mini-stat span { color:#7b879b; font-size:.78rem; font-weight:700; }
        .event-form { border-color:#dce5fb; background:linear-gradient(135deg,#fff,#f7f9ff); }
        .filter-tabs { display:flex; flex-wrap:wrap; gap:8px; }
        .filter-tabs button { min-height:39px; padding:8px 15px; border:1px solid #e0e6f0; border-radius:999px; color:#63708a; background:#fff; font-size:.82rem; font-weight:800; }
        .filter-tabs button.selected { border-color:#2457e6; color:#fff; background:#2457e6; }
        .event-list { display:flex; flex-direction:column; gap:12px; }
        .event-card { padding:17px; }
        .event-date-tile { display:flex; flex:0 0 62px; flex-direction:column; align-items:center; justify-content:center; min-height:68px; border-radius:15px; color:#244fbd; background:#edf3ff; }
        .event-date-tile strong { font:800 1.45rem 'Manrope',sans-serif; }
        .event-date-tile span { font-size:.73rem; font-weight:800; text-transform:uppercase; }
        .event-meta { display:flex; flex-wrap:wrap; gap:10px; margin-bottom:5px; color:#6f80a2; font-size:.68rem; font-weight:800; letter-spacing:.06em; }
        .event-details h3 { margin:4px 0; font:800 1rem 'Manrope',sans-serif; }
        .event-details p { margin:4px 0; }
        .event-venue { color:#586780; font-size:.86rem; }
        .score { color:#1d4ed8; font:800 clamp(2rem,5vw,3.1rem) 'Manrope',sans-serif; }
        .team { text-align:center; }
        .status { text-align:center; }
        .status strong { display:block; margin:8px 0; font:800 1.6rem 'Manrope',sans-serif; }
        .admin { color:var(--ink); }
        .toast { position:fixed; left:50%; bottom:18px; transform:translateX(-50%); z-index:1100; max-width:min(560px,calc(100vw - 28px)); padding:10px 16px; border-radius:12px; background:#172033; color:#fff; box-shadow:0 10px 28px #0f172a30; }
        .app-footer { margin-top:30px; text-align:center; font-size:.76rem; }



        .sport-winner-card { display:flex; flex-direction:column; gap:15px; }
        .sport-winner-heading { display:flex; align-items:center; gap:12px; }
        .sport-winner-heading .emoji { flex:none; }
        .medal-entry-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; }
        .medal-entry { display:flex; flex-direction:column; gap:9px; min-width:0; padding:13px; border:1px solid #edf0f5; border-radius:14px; background:#fbfcff; }
        .medal-entry > strong { font-size:.86rem; }

        .table-wrap { width:100%; overflow-x:auto; }
        .medal-table { width:100%; border-collapse:collapse; min-width:460px; text-align:left; }
        .medal-table th,.medal-table td { padding:13px 12px; border-bottom:1px solid #edf0f5; }
        .medal-table th { color:#748096; font-size:.76rem; letter-spacing:.04em; }
        .medal-table td { color:#35425b; }
        .medal-table tbody tr:first-child td:first-child { color:#b78116; font-weight:900; }

        .hero-panel { display:flex; align-items:center; justify-content:space-between; gap:20px; padding:clamp(24px,4vw,42px); border-radius:24px; color:#fff; background:radial-gradient(circle at 85% 15%,#ffffff28,transparent 17rem),linear-gradient(120deg,#14234e,#2457c9 68%,#ed4b54); box-shadow:0 18px 45px #203d8825; }
        .hero-panel h2 { margin:9px 0; font:800 clamp(1.65rem,4vw,2.7rem)/1.15 'Manrope',sans-serif; }
        .hero-panel p { margin:0; color:#dce6ff; }
        .hero-trophy { font-size:clamp(3rem,8vw,6rem); filter:drop-shadow(0 10px 12px #08163855); }
        .dashboard-stats { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; }
        .dashboard-stats .mini-stat strong { font-size:2rem; }
        .dashboard-grid { align-items:stretch; }
        .row { display:flex; align-items:center; gap:10px; }
        .spread { justify-content:space-between; }
        .row h3 { margin:0; }
        .text-button { border:0; color:#2457e6; background:transparent; font-weight:800; cursor:pointer; }
        .standings-row { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:11px 0; border-bottom:1px solid #edf0f5; }
        .standings-row:last-child { border-bottom:0; }
        .standings-row span { color:#68758d; text-align:right; font-size:.86rem; }
        .countdown-date { color:#2457e6; font-weight:800; }
        .share-layout { display:grid; grid-template-columns:160px 1fr; align-items:center; gap:20px; }
        .qr-image { width:160px; height:160px; padding:8px; border:1px solid #e6eaf2; border-radius:15px; background:#fff; }
        .share-layout .btn { margin:5px 8px 5px 0; }
        .tiny-note { color:#9aa3b2; font-size:.7rem; }
        .news-gallery { display:flex; gap:5px; overflow-x:auto; background:#edf0f6; }
        .news-gallery .news-image { flex:1 0 100%; min-width:0; }
        .news-card:has(.news-gallery .news-image:nth-child(2)) .news-gallery .news-image { flex:1 0 48%; height:190px; }
        .medal-line { display:flex; justify-content:center; gap:15px; margin:12px 0; font-size:1.35rem; font-weight:800; }
        .calendar-panel { gap:14px; }
        .calendar-grid { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:6px; }
        .calendar-weekday { padding:7px 0; color:#8490a5; text-align:center; font-size:.72rem; font-weight:800; }
        .calendar-day { position:relative; min-height:43px; border:1px solid #edf0f5; border-radius:10px; color:#33415c; background:#fff; font-weight:700; }
        .calendar-day.today { border-color:#2457e6; color:#2457e6; }
        .calendar-day.chosen { color:#fff; background:#2457e6; }
        .calendar-day i { position:absolute; left:50%; bottom:5px; width:5px; height:5px; border-radius:50%; background:#ef5962; transform:translateX(-50%); }
        .calendar-day.chosen i { background:#fff; }
        .calendar-selected { padding:12px; border-radius:12px; background:#f5f7fc; }
        .calendar-selected p { margin:8px 0 0; }
        .calendar-link { display:inline-flex; align-items:center; justify-content:center; text-decoration:none; white-space:nowrap; }
        .team-profile { text-align:center; overflow:hidden; }
        .team-profile.blue { border-top:5px solid #2e62e8; }
        .team-profile.red { border-top:5px solid #ed4b54; }
        .team-crest { display:grid; place-items:center; width:74px; height:74px; margin:0 auto 14px; border-radius:24px; background:#edf3ff; font-size:2.5rem; }
        .team-profile.red .team-crest { background:#fff0f0; }
        .team-profile h3 { margin:7px 0; font:800 1.4rem 'Manrope',sans-serif; }
        .team-total { color:#2457e6; font:800 3rem 'Manrope',sans-serif; }
        .team-profile-footer { display:flex; justify-content:space-between; padding:10px 2px; border-top:1px solid #edf0f5; color:#77839a; }
        .team-profile-footer strong { color:#263550; }
        .filter-tabs { overflow-x:auto; padding-bottom:3px; }


        .dark-mode { --ink:#eef3ff; --muted:#a9b5cc; background:#10182b; color:#eef3ff; }
        .dark-mode .main-column { background:#10182b; }
        .dark-mode .panel,.dark-mode .topbar,.dark-mode input,.dark-mode select,.dark-mode textarea { background:#19243a; color:#eef3ff; border-color:#2d3b56; }
        .dark-mode .muted,.dark-mode .news-body,.dark-mode .event-venue { color:#a9b5cc; }
        .notice-toggle,.theme-toggle { min-height:38px; padding:7px 10px; }
        .notice-panel { position:fixed; z-index:950; top:72px; right:18px; width:min(430px,calc(100vw - 30px)); max-height:calc(100vh - 100px); overflow:auto; box-shadow:0 16px 50px #101b3740; }
        .notice-item { padding:12px 0; border-bottom:1px solid #e8edf5; }
        .notice-item p { margin:6px 0; color:var(--muted); }
        .notice-item small { color:#8793a8; }
        .full-span { grid-column:1/-1; }
        .bracket-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; }
        .bracket-round { display:flex; flex-direction:column; gap:10px; padding:12px; border-radius:14px; background:#f5f7fc; }
        .bracket-match { display:flex; flex-direction:column; gap:6px; padding:12px; border:1px solid #e5eaf3; border-radius:12px; background:#fff; }
        .bracket-match span { display:flex; justify-content:space-between; gap:8px; }
        .bracket-match small { color:#8290a5; }
        .match-card { display:flex; flex-direction:column; gap:14px; }
        .match-score-row { display:grid; grid-template-columns:1fr auto 1fr; align-items:center; gap:14px; text-align:center; }
        .match-score-row strong { font:800 1.5rem 'Manrope',sans-serif; }
        .match-score-row input { max-width:90px; text-align:center; }
        .player-card { display:flex; flex-direction:column; gap:8px; }
        .player-card h3 { margin:0; }
        .player-avatar { display:grid; place-items:center; width:54px; height:54px; border-radius:18px; background:#edf3ff; font-size:1.7rem; }
        .gallery-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:15px; }
        .gallery-card { overflow:hidden; padding:0; }
        .gallery-card img { width:100%; height:210px; object-fit:cover; background:#edf0f6; }
        .gallery-caption { display:flex; flex-direction:column; gap:4px; padding:14px; }
        .gallery-caption span { color:#8190a7; font-size:.78rem; }
        .analytics-row { display:grid; grid-template-columns:minmax(90px,1fr) minmax(80px,1.4fr) auto auto auto; align-items:center; gap:9px; font-size:.8rem; }
        .bar-track { height:10px; overflow:hidden; border-radius:99px; background:#e9edf5; }
        .bar-track i { display:block; height:100%; border-radius:99px; background:linear-gradient(90deg,#2457e6,#ef5962); }
        .nav { max-height:calc(100vh - 160px); overflow-y:auto; }
        .row.wrap { flex-wrap:wrap; }

        @media(max-width:900px) { .sidebar { width:210px; } .main-column { margin-left:210px; padding:28px 22px; } .featured-news { grid-template-columns:1fr; } .featured-news .news-image { height:260px; min-height:0; } .dashboard-stats { grid-template-columns:repeat(2,minmax(0,1fr)); } }
        @media(max-width:700px) {
          .sidebar { inset:auto 0 0; width:100%; height:76px; padding:7px 9px calc(7px + env(safe-area-inset-bottom)); flex-direction:row; align-items:center; background:rgba(17,28,61,.97); backdrop-filter:blur(18px); box-shadow:0 -8px 28px #10204b24; }
          .sidebar-brand,.sidebar-caption,.sidebar-bottom { display:none; }
          .nav { display:flex; flex-direction:row; gap:4px; width:100%; overflow-x:auto; overflow-y:hidden; max-height:none; }
          .nav button { flex:0 0 68px; min-width:68px; min-height:58px; padding:5px 2px; flex-direction:column; justify-content:center; gap:3px; border-radius:12px; font-size:.69rem; }
          .nav button span:first-child { width:auto; font-size:1.08rem; }
          .main-column { margin:0; padding:17px 14px 105px; }
          .topbar { margin-bottom:25px; padding-bottom:17px; }
          .topbar h1 { max-width:70vw; font-size:1.2rem; }
          .topbar .badge { font-size:.58rem; padding:6px 8px; }
          .mobile-settings { display:block; }
          .grid,.news-grid,.form-grid { grid-template-columns:1fr; }
          .medal-entry-grid { grid-template-columns:1fr; }
          .dashboard-stats { grid-template-columns:repeat(2,minmax(0,1fr)); }
          .share-layout { grid-template-columns:1fr; }
          .qr-image { width:145px; height:145px; }
          .hero-trophy { font-size:3rem; }
          .calendar-day { min-height:38px; }
          .standings-row { align-items:flex-start; flex-direction:column; gap:4px; }
          .standings-row span { text-align:left; }
          .featured-news { grid-column:auto; }
          .featured-news .news-image { height:220px; }
          .news-image { height:200px; }
          .panel { padding:15px; border-radius:16px; }
          .news-card { padding:0; }
          .news-content { padding:16px; }
          .event-summary-grid { gap:8px; }
          .mini-stat { padding:12px 9px; }
          .mini-stat strong { font-size:1.35rem; }
          .mini-stat span { font-size:.68rem; }
          .winner { align-items:flex-start; flex-wrap:wrap; }
          .winner-main { flex:1 1 calc(100% - 60px); }
          .winner > .badge { margin-left:57px; }
          .event-card { align-items:flex-start; flex-wrap:wrap; }
          .event-date-tile { flex-basis:54px; min-height:62px; }
          .event-details { flex:1 1 calc(100% - 75px); }
          .event-card > .btn { margin-left:69px; }
          .notice-panel { top:auto !important; right:10px !important; bottom:88px !important; width:calc(100vw - 20px) !important; max-height:calc(100dvh - 110px) !important; }
          .bracket-grid,.gallery-grid { grid-template-columns:1fr; }
          .match-score-row { grid-template-columns:1fr; }
          .admin { top:auto !important; right:10px !important; bottom:88px !important; width:calc(100vw - 20px) !important; max-height:calc(100dvh - 110px) !important; border-radius:18px; }
          .toast { bottom:91px; }
          .app-footer { padding-bottom:6px; }
        }
        @media(max-width:380px) { .main-column { padding-left:10px; padding-right:10px; } .nav button { font-size:.58rem; } .nav button span:first-child { font-size:.95rem; } .topbar .badge { display:none; } }
        @media(prefers-reduced-motion:reduce) { html { scroll-behavior:auto; } *,*::before,*::after { animation-duration:.01ms !important; transition-duration:.01ms !important; } }
      `}</style>

      {message && <div className="toast" role="status">{message}</div>}
      <footer className="muted app-footer">ARENA • Live tournament management</footer>
      </div>
    </main>
  );
}
