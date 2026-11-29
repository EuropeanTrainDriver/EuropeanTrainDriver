const firebaseConfig = {
    apiKey: "AIzaSyBVfXUExG5FwLQiL1xFmfgQeeDFZKvG-P8", 
    authDomain: "european-train-driver.firebaseapp.com",
    projectId: "european-train-driver",
    storageBucket: "european-train-driver.firebasestorage.app"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();

let isModerator = false;
let activeCategory = "All";
let currentUserNick = "";
let emergencyActive = false;
let isMutedForMe = false;

// =======================================================
// 24/7 RADIO CHAT DJ LOGIKA (BESKONAČNI LOOP I SINHRONIZACIJA)
// =======================================================
const tag = document.createElement('script');
tag.src = "https://www.youtube.com/iframe_api";
const firstScriptTag = document.getElementsByTagName('script')[0];
firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);

let djPlayer = null;
let isDjReady = false;
let latestDjData = { videoId: "", startTime: 0 };

window.onYouTubeIframeAPIReady = function() {
    djPlayer = new YT.Player('dj-yt-player', {
        height: '0', width: '0', videoId: '',
        playerVars: { 'autoplay': 1, 'controls': 0, 'playsinline': 1 },
        events: {
            'onReady': () => {
                isDjReady = true;
                applyDjRadioSync();
            },
            'onStateChange': (event) => {
                // Kada pesma dođe do kraja, automatski je vrti ponovo od početka (24/7 radio)
                if (event.data === YT.PlayerState.ENDED && latestDjData.videoId) {
                    djPlayer.seekTo(0);
                    djPlayer.playVideo();
                }
                // Kada video krene da se učitava/svira, proveravamo da li je prošao prvi krug
                if (event.data === YT.PlayerState.PLAYING && latestDjData.videoId) {
                    syncToExactLoopPosition();
                }
            },
            'onError': (e) => console.log("YT DJ Error:", e)
        }
    });
};

// Pomoćna funkcija koja precizno računa gde je pesma stala (čak i ako se već obrnula 5 puta)
let hasSyncedCurrentLoad = false;
function syncToExactLoopPosition() {
    if (hasSyncedCurrentLoad || !djPlayer || !djPlayer.getDuration) return;
    
    const duration = djPlayer.getDuration();
    if (duration && duration > 0 && latestDjData.startTime > 0) {
        const totalElapsedSeconds = Math.floor((Date.now() - latestDjData.startTime) / 1000);
        // Modulo (%) računa tačnu sekundu unutar trenutnog kruga pesme
        const exactCurrentSecond = totalElapsedSeconds % Math.floor(duration);
        
        // Ako je razlika veća od 3 sekunde, premotaj na tačan trenutak
        if (Math.abs(djPlayer.getCurrentTime() - exactCurrentSecond) > 3) {
            djPlayer.seekTo(exactCurrentSecond, true);
        }
        hasSyncedCurrentLoad = true;
    }
}

function applyDjRadioSync() {
    if(!isDjReady || !djPlayer) return;
    const btnSync = document.getElementById("btn-sync-dj");
    hasSyncedCurrentLoad = false;

    if(latestDjData.videoId) {
        const isChatActive = document.getElementById("section-chat").classList.contains("active-section");
        if(isChatActive) {
            const initialElapsed = Math.floor((Date.now() - latestDjData.startTime) / 1000);
            
            djPlayer.loadVideoById({
                videoId: latestDjData.videoId,
                startSeconds: initialElapsed > 0 ? initialElapsed : 0
            });
            
            if(isModerator && isMutedForMe) {
                djPlayer.mute();
            } else {
                djPlayer.unMute();
            }

            setTimeout(() => {
                if(djPlayer.getPlayerState() !== 1 && btnSync && (!isModerator || !isMutedForMe)) { 
                    btnSync.style.display = "block";
                } else if(btnSync) {
                    btnSync.style.display = "none";
                }
            }, 1200);
        } else {
            djPlayer.cueVideoById(latestDjData.videoId);
            if(btnSync) btnSync.style.display = "none";
        }
    } else {
        djPlayer.stopVideo();
        if(btnSync) btnSync.style.display = "none";
    }
}

// Slušamo promene u bazi u realnom vremenu
db.collection("settings").doc("chat_dj").onSnapshot((doc) => {
    if(doc.exists) {
        latestDjData = {
            videoId: doc.data().videoId || "",
            startTime: doc.data().startTime || Date.now()
        };
        applyDjRadioSync();
    }
});

document.getElementById("btn-sync-dj")?.addEventListener("click", (e) => {
    if(isDjReady && djPlayer) {
        hasSyncedCurrentLoad = false;
        djPlayer.playVideo();
        e.target.style.display = "none";
        showToast("Povezan na 24/7 DJ Radio!", "success");
    }
});

// =======================================================
// DJ PLAYLIST MENADŽER
// =======================================================
let currentPlaylistSongs = [];

db.collection("dj_playlist").orderBy("timestamp", "asc").onSnapshot((snapshot) => {
    const list = document.getElementById("dj-playlist");
    if(!list) return;
    list.innerHTML = "";
    currentPlaylistSongs = [];
    
    if(snapshot.empty) {
        list.innerHTML = `<div style="color: var(--text-muted); text-align: center; margin-top: 40px; font-size: 0.85rem;">Playlist is empty. Add links above.</div>`;
        return;
    }

    snapshot.forEach(doc => {
        const data = doc.data();
        currentPlaylistSongs.push({ id: doc.id, videoId: data.videoId, title: data.title });
        
        list.innerHTML += `
            <div class="dj-playlist-item">
                <span class="dj-playlist-title" title="${data.title}">🎵 ${data.title}</span>
                <div class="dj-playlist-actions">
                    <button class="btn-play-song" type="button" onclick="window.playDjSong('${data.videoId}')">▶ Play</button>
                    <button class="btn-remove-song" type="button" onclick="window.deleteDjSong('${doc.id}')">✖</button>
                </div>
            </div>
        `;
    });
});

document.getElementById("btn-add-dj-playlist")?.addEventListener("click", async () => {
    if(!isModerator) return;
    const urlInput = document.getElementById("dj-youtube-url");
    const url = urlInput.value.trim();
    const ytId = url.match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|v=)([^#&?]*).*/)?.[2];
    
    if(!ytId) return showToast("Unesite validan YouTube link.", "error");

    urlInput.value = "Učitavanje naziva pesme...";
    try {
        const res = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(url)}`);
        const data = await res.json();
        
        await db.collection("dj_playlist").add({
            title: data.title || "Unknown Audio Track",
            videoId: ytId,
            timestamp: Date.now()
        });
        
        urlInput.value = "";
        showToast("Pesma uspešno dodata u playlistu!", "success");
    } catch (err) {
        urlInput.value = "";
        db.collection("dj_playlist").add({
            title: "Audio Track (" + ytId + ")",
            videoId: ytId,
            timestamp: Date.now()
        });
        showToast("Pesma dodata (naziv nije učitan).", "success");
    }
});

window.deleteDjSong = function(docId) {
    if(!isModerator) return;
    db.collection("dj_playlist").doc(docId).delete()
    .then(() => showToast("Pesma obrisana iz plejliste."))
    .catch(err => showToast("Greška pri brisanju", "error"));
}

// Upisujemo tačno vreme (startTime) kada moderator pusti pesmu
window.playDjSong = function(videoId) {
    if(!isModerator) return;
    db.collection("settings").doc("chat_dj").set({ 
        videoId: videoId, 
        startTime: Date.now(), 
        timestamp: Date.now() 
    });
    showToast("24/7 Radio stream je pokrenut!", "success");
}

document.getElementById("btn-clear-playlist")?.addEventListener("click", async () => {
    if(!isModerator) return;
    if(!confirm("Da li ste sigurni da želite da ispraznite celu playlistu?")) return;
    
    try {
        const snapshot = await db.collection("dj_playlist").get();
        const batch = db.batch();
        snapshot.docs.forEach((doc) => {
            batch.delete(doc.ref);
        });
        await batch.commit();
        showToast("Plejlista je u potpunosti ispražnjena.");
    } catch(err) {
        showToast("Greška pri pražnjenju plejliste.", "error");
    }
});

document.getElementById("btn-shuffle-dj")?.addEventListener("click", () => {
    if(!isModerator) return;
    if(currentPlaylistSongs.length === 0) return showToast("Plejlista je prazna!", "warning");
    
    const randomIndex = Math.floor(Math.random() * currentPlaylistSongs.length);
    const randomSong = currentPlaylistSongs[randomIndex];
    
    window.playDjSong(randomSong.videoId);
    showToast(`Nasumično pušteno: ${randomSong.title}`, "success");
});

document.getElementById("btn-mute-dj")?.addEventListener("click", (e) => {
    if(!isModerator) return;
    isMutedForMe = !isMutedForMe;
    
    if(djPlayer && djPlayer.mute && djPlayer.unMute) {
        if(isMutedForMe) {
            djPlayer.mute();
            e.target.style.background = "#3b82f6";
            e.target.style.color = "#fff";
            showToast("DJ je utišan samo za tebe.");
        } else {
            djPlayer.unMute();
            e.target.style.background = "transparent";
            e.target.style.color = "#3b82f6";
            showToast("DJ je ponovo uključen za tebe.");
        }
    }
});

document.getElementById("btn-stop-dj")?.addEventListener("click", () => {
    if(!isModerator) return;
    db.collection("settings").doc("chat_dj").set({ videoId: "", startTime: 0, timestamp: Date.now() });
    showToast("DJ Stream zaustavljen.");
});

// =======================================================
// EMOJI FOLDER
// =======================================================
const emojiArray = ["😀","😃","😄","😁","😆","😅","😂","🤣","😊","😇","🙂","🙃","😉","😌","😍","🥰","😘","😗","😙","😚","😋","😛","😝","😜","🤪","🤨","🧐","🤓","😎","🤩","🥳","😏","😒","😞","😔","😟","😕","🙁","☹️","😣","😖","😫","😩","🥺","😢","😭","🚂","🚆","🚨","🚧"];
const emojiContainer = document.getElementById("emoji-picker");

emojiArray.forEach(em => {
    let span = document.createElement("span");
    span.className = "emoji-item";
    span.textContent = em;
    span.addEventListener("click", () => {
        if(!currentUserNick) return showToast("Set Call Sign first!", "warning");
        document.getElementById("chat-input").value += em;
    });
    emojiContainer.appendChild(span);
});

document.getElementById("btn-emoji-toggle")?.addEventListener("click", () => {
    emojiContainer.classList.toggle("hidden");
});

// =======================================================
// REAL-TIME PRESENCE SISTEM (SAMO PRIJAVLJENI U ČETU)
// =======================================================
function updateGlobalPresence() {
    const nick = currentUserNick.trim();
    if (!nick) return;

    db.collection("presence").doc(nick).set({ 
        lastActive: firebase.firestore.FieldValue.serverTimestamp(), 
        isMod: isModerator,
        isGuest: false 
    }, { merge: true });
}

setInterval(() => {
    if (currentUserNick) {
        updateGlobalPresence();
    }
}, 15000);

window.addEventListener("beforeunload", () => {
    if (currentUserNick) {
        db.collection("presence").doc(currentUserNick).delete();
    }
});

document.getElementById("chat-nickname")?.addEventListener("input", (e) => {
    currentUserNick = e.target.value.trim();
    const chatInput = document.getElementById("chat-input");
    const sendBtn = document.getElementById("send-chat-btn");
    
    const license = document.getElementById("driver-license");
    const licenseName = document.getElementById("license-name");
    
    if(currentUserNick.length > 0) {
        chatInput.disabled = false; sendBtn.disabled = false; 
        if(license) {
            license.classList.remove("hidden-for-users");
            if(licenseName) licenseName.textContent = currentUserNick.toUpperCase();
        }
        updateGlobalPresence();
    } else {
        chatInput.disabled = true; sendBtn.disabled = true;
        if(license) license.classList.add("hidden-for-users");
    }
});

setInterval(() => {
    db.collection("presence").onSnapshot((snapshot) => {
        const statOnline = document.getElementById("stat-online");
        const list = document.getElementById("online-users-list");
        
        let onlineCount = 0;
        if(list) list.innerHTML = "";

        snapshot.forEach(doc => {
            const data = doc.data();
            if (data.lastActive) {
                const lastActiveTime = data.lastActive.toMillis ? data.lastActive.toMillis() : data.lastActive;
                
                if (Date.now() - lastActiveTime < 35000 && !data.isGuest) {
                    onlineCount++;
                    if(list) {
                        const modClass = data.isMod ? "mod-online" : "";
                        list.innerHTML += `<li class="online-user ${modClass}" onclick="mentionUser('${doc.id}')">${doc.id}</li>`;
                    }
                } else if (Date.now() - lastActiveTime >= 35000) {
                    db.collection("presence").doc(doc.id).delete();
                }
            }
        });

        if(statOnline) { statOnline.textContent = onlineCount > 0 ? onlineCount : 1; }
    });
}, 5000);

// =======================================================
// OSTATAK SISTEMA
// =======================================================
db.collection("subscribers").onSnapshot((snapshot) => {
    const followerEl = document.getElementById('stat-followers');
    if(followerEl) followerEl.textContent = snapshot.size; 
});
document.getElementById("btn-follow-site")?.addEventListener("click", () => document.getElementById("subscribe-modal").classList.add("show"));
document.getElementById("btn-close-sub")?.addEventListener("click", () => document.getElementById("subscribe-modal").classList.remove("show"));
document.getElementById("btn-submit-sub")?.addEventListener("click", () => {
    const email = document.getElementById("sub-email").value.trim();
    if(email.includes("@") && email.includes(".")) {
        db.collection("subscribers").add({ email: email, timestamp: firebase.firestore.FieldValue.serverTimestamp() });
        document.getElementById("sub-email").value = "";
        document.getElementById("subscribe-modal").classList.remove("show");
        showToast("Official Authorization Confirmed. Welcome Aboard!", "success");
    } else showToast("ERROR: Invalid Email Format.", "error");
});

let tunnelOn = false;
document.getElementById("btn-tunnel")?.addEventListener("click", (e) => {
    tunnelOn = !tunnelOn; document.body.classList.toggle("tunnel-mode", tunnelOn);
    e.target.style.background = tunnelOn ? "var(--terminal-green)" : "transparent";
});
let cabLightOn = false;
document.getElementById("btn-cab-light")?.addEventListener("click", (e) => {
    cabLightOn = !cabLightOn; document.body.classList.toggle("cab-light-active", cabLightOn);
    e.target.style.background = cabLightOn ? "var(--terminal-green)" : "transparent";
});
let wipersOn = false;
document.getElementById("btn-wipers")?.addEventListener("click", (e) => {
    wipersOn = !wipersOn; document.getElementById("wiper-container").classList.toggle("wiping", wipersOn);
    e.target.style.background = wipersOn ? "var(--terminal-green)" : "transparent";
});
let weatherOn = false;
document.getElementById("btn-weather")?.addEventListener("click", (e) => {
    weatherOn = !weatherOn; document.getElementById("weather-overlay").classList.toggle("raining", weatherOn);
    e.target.style.background = weatherOn ? "var(--terminal-green)" : "transparent";
});

setInterval(() => {
    const clockEl = document.getElementById('dispatch-clock');
    if(clockEl) clockEl.textContent = new Date().toLocaleTimeString('en-GB', { hour12: false });
}, 1000);

const mobileBtn = document.getElementById('mobile-menu-toggle');
const navContent = document.getElementById('nav-content');
mobileBtn.addEventListener('click', () => navContent.classList.toggle('show-mobile'));

document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        document.querySelectorAll('.page-section').forEach(sec => sec.classList.remove('active-section'));
        
        const target = e.target.getAttribute('data-target');
        document.getElementById(target).classList.add('active-section');
        navContent.classList.remove('show-mobile');

        if(isDjReady && djPlayer) {
            if (target === 'section-chat' && latestDjData.videoId) {
                applyDjRadioSync();
            } else {
                djPlayer.pauseVideo();
            }
        }
    });
});

window.addEventListener('load', () => {
    setTimeout(() => {
        document.getElementById('boot-status').textContent = "Connection Established. Welcome.";
        setTimeout(() => { document.getElementById('boot-sequence').classList.add('hidden'); }, 800);
    }, 1500);
});

db.collection("settings").doc("radio").onSnapshot((doc) => {
    if(doc.exists) {
        const player = document.getElementById("station-radio");
        const newUrl = doc.data().url;
        if(player && newUrl && player.src !== newUrl) {
            player.pause(); player.removeAttribute('src'); player.load(); player.src = newUrl;
            player.onerror = function() { showToast("GRESKA: Netačan radio format.", "error"); };
            try { player.load(); showToast("Radio Link Primljen.", "success"); } catch (err) {}
        }
    }
});
document.getElementById("set-radio-btn")?.addEventListener("click", () => {
    if (!isModerator) return;
    const url = document.getElementById("radio-url-input").value.trim();
    if (!url) return;
    if (url.startsWith("http://")) return showToast("UPOZORENJE: Link MORA početi sa 'https://'!", "error");
    if (url.includes("youtube.com") || url.includes("youtu.be")) return showToast("GRESKA: Youtube linkovi idu u Chat DJ!", "error");
    db.collection("settings").doc("radio").set({ url: url }).catch(e => showToast("Greška", "error"));
    document.getElementById("radio-url-input").value = "";
});

const pageLoadTime = Date.now();
db.collection("events").orderBy("timestamp", "desc").limit(1).onSnapshot((snapshot) => {
    snapshot.forEach((doc) => {
        const data = doc.data();
        if(data.timestamp && data.timestamp.toMillis() > pageLoadTime && window.AudioEngine) {
            if(data.sound === "horn") window.AudioEngine.playSfx("sound-horn", 0.7);
            if(data.sound === "announce") window.AudioEngine.playSfx("sound-announce", 0.7);
        }
    });
});
document.getElementById("sfx-horn")?.addEventListener("click", () => { if(isModerator) db.collection("events").add({ sound: "horn", timestamp: firebase.firestore.FieldValue.serverTimestamp() }); });
document.getElementById("sfx-announce")?.addEventListener("click", () => { if(isModerator) db.collection("events").add({ sound: "announce", timestamp: firebase.firestore.FieldValue.serverTimestamp() }); });

auth.onAuthStateChanged((user) => {
    isModerator = !!user;
    document.getElementById("mod-btn").textContent = isModerator ? "🔓 Logout" : "🔒 Access";
    document.querySelectorAll('.mod-only-element').forEach(el => el.style.setProperty('display', isModerator ? 'block' : 'none', 'important'));
});
document.getElementById("submit-login-btn").addEventListener("click", () => {
    auth.signInWithEmailAndPassword(document.getElementById("mod-email").value, document.getElementById("mod-pass").value)
    .then(() => { document.getElementById('login-modal').classList.remove('show'); showToast("Authorization Granted."); setTimeout(() => location.reload(), 1000); })
    .catch(err => showToast("Auth Failed", "error"));
});
document.getElementById("mod-btn").addEventListener("click", () => {
    if (isModerator) { auth.signOut().then(() => { setTimeout(() => location.reload(), 1000); }); }
    else document.getElementById('login-modal').classList.add('show');
});
document.getElementById("btn-close-login").addEventListener("click", () => document.getElementById('login-modal').classList.remove('show'));

let videos = [];
db.collection("videos").orderBy("timestamp", "desc").onSnapshot((snapshot) => {
    videos = []; let totalViews = 0;
    snapshot.forEach((doc) => { videos.push({ id: doc.id, ...doc.data() }); totalViews += (doc.data().views || 0); });
    document.getElementById("stat-videos").textContent = videos.length; document.getElementById("stat-views").textContent = totalViews; renderVideos();
});
document.getElementById("publish-btn")?.addEventListener("click", async () => {
    if (!isModerator) return;
    const urlVal = document.getElementById("video-url").value; const catVal = document.getElementById("video-category").value;
    const ytId = urlVal.match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|v=)([^#&?]*).*/)?.[2];
    if (!ytId) return showToast("Invalid YouTube link!", "error");
    try {
        const res = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(urlVal)}`); const data = await res.json();
        db.collection("videos").add({ title: data.title || "ETD Operation", videoId: ytId, category: catVal, views: 0, timestamp: firebase.firestore.FieldValue.serverTimestamp() });
        document.getElementById("video-url").value = ""; showToast("Route added!");
    } catch (err) {}
});
document.getElementById("category-tabs")?.addEventListener("click", (e) => {
    if (e.target.classList.contains("tab-btn")) {
        document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
        e.target.classList.add("active"); activeCategory = e.target.getAttribute("data-cat"); renderVideos();
    }
});
function renderVideos() {
    const feed = document.getElementById("video-feed"); if(!feed) return; feed.innerHTML = "";
    videos.filter(v => activeCategory === "All" || v.category === activeCategory).forEach((item, index) => {
        const card = document.createElement("div"); card.className = `video-card`;
        card.innerHTML = `
            <div class="preview-thumb" onclick="openTheater('${item.videoId}', '${item.id}', ${item.views})">
                <img src="https://img.youtube.com/vi/${item.videoId}/hqdefault.jpg" alt="thumbnail"><div class="play-overlay-btn">▶</div>
            </div>
            <div class="card-body">
                <div class="card-meta">${item.category} • 👁️ ${item.views || 0}</div><h3>${item.title}</h3>
                ${isModerator ? `<button class="btn-secondary" style="width:100%; border-color:#dc2626; color:#dc2626; margin-top:10px;" onclick="deleteDoc('videos', '${item.id}')">Revoke Data</button>` : ""}
            </div>`;
        feed.appendChild(card);
    });
}
window.openTheater = function(videoId, docId, currentViews) {
    db.collection("videos").doc(docId).update({ views: currentViews + 1 });
    const modal = document.getElementById("theater-modal"); document.getElementById("theater-iframe").src = `https://www.youtube.com/embed/${videoId}?autoplay=1&modestbranding=1`;
    modal.classList.add('show', 'connecting'); setTimeout(() => modal.classList.remove('connecting'), 1200);
};
document.getElementById("btn-close-theater").addEventListener("click", () => {
    document.getElementById("theater-iframe").src = ""; document.getElementById("theater-modal").classList.remove('show');
});

db.collection("timetable").orderBy("time", "asc").onSnapshot((snapshot) => {
    const list = document.getElementById("schedule-list"); if(!list) return; list.innerHTML = "";
    snapshot.forEach((doc) => {
        const item = doc.data(); const d = new Date(item.time); const timeStr = d.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        let status = "SCHEDULED"; let statusClass = ""; if(d < new Date()) { status = "DEPARTED"; statusClass = "status-on-time"; }
        const modDel = isModerator ? `<button onclick="deleteDoc('timetable', '${doc.id}')" style="background:none; border:none; color:var(--station-red); font-size:1.2rem; cursor:pointer; margin-left:15px;">✖</button>` : "";
        list.innerHTML += `<div class="schedule-row"><span>${d.toLocaleDateString()} ${timeStr}</span><span>${item.route}</span><span class="${statusClass} hide-mobile">${status} ${modDel}</span></div>`;
    });
});
document.getElementById("add-schedule-btn")?.addEventListener("click", () => {
    if (!isModerator) return;
    const route = document.getElementById("route-name").value; const time = document.getElementById("route-time").value;
    if(route && time) {
        db.collection("timetable").add({ route, time }); document.getElementById("route-name").value = ""; showToast("Schedule uploaded!");
        if(window.AudioEngine) window.AudioEngine.speak("Attention please. A new route to " + route + " has been officially authorized by dispatch.");
    }
});

db.collection("gallery").orderBy("timestamp", "desc").onSnapshot((snapshot) => {
    const grid = document.getElementById("image-gallery-grid"); if(!grid) return; grid.innerHTML = "";
    snapshot.forEach((doc) => { 
        const item = doc.data();
        grid.innerHTML += `<div class="gallery-item" style="padding: 1rem;"><img src="${item.url}" alt="Gallery" style="border-radius: 4px; width: 100%; aspect-ratio: 16/9; object-fit: cover;">${isModerator ? `<button class="btn-secondary" style="margin-top:10px; width:100%; border-color:#dc2626; color:#dc2626;" onclick="deleteDoc('gallery', '${doc.id}')">Erase File</button>` : ""}</div>`;
    });
});
document.getElementById("add-image-btn")?.addEventListener("click", () => {
    if (!isModerator) return; const url = document.getElementById("image-url").value.trim();
    if(url) { db.collection("gallery").add({ url: url, timestamp: firebase.firestore.FieldValue.serverTimestamp() }); document.getElementById("image-url").value = ""; showToast("Image stored!"); }
});

let initialLoad = true;
db.collection("chat").orderBy("timestamp", "desc").limit(50).onSnapshot((snapshot) => {
    const chatBox = document.getElementById("chat-messages"); if(!chatBox) return; chatBox.innerHTML = "";
    const msgs = []; snapshot.forEach(doc => msgs.unshift(doc.data())); 
    msgs.forEach(msg => chatBox.innerHTML += `<div class="chat-msg ${msg.isMod ? "mod-msg" : ""}"><span class="nick">${msg.nick}:</span><span class="text">${msg.text}</span></div>`);
    chatBox.scrollTop = chatBox.scrollHeight;
    if(!initialLoad && msgs.length > 0 && window.AudioEngine) window.AudioEngine.playSfx("sound-chat", 0.5);
    initialLoad = false;
});

document.getElementById("send-chat-btn")?.addEventListener("click", () => {
    const text = document.getElementById("chat-input").value.trim();
    if(text && currentUserNick) {
        db.collection("chat").add({ nick: currentUserNick, text, isMod: isModerator, timestamp: firebase.firestore.FieldValue.serverTimestamp() })
        .then(() => { document.getElementById("chat-input").value = ""; updateGlobalPresence(); emojiContainer.classList.add("hidden"); })
        .catch(error => showToast("Greška pri slanju poruke!", "error"));
    }
});

window.mentionUser = function(nick) { if(!currentUserNick) return showToast("Set Call Sign first!", "warning"); const input = document.getElementById("chat-input"); input.value += `@${nick} `; input.focus(); };
window.editPage = function(id) { if(!isModerator) return; const el = document.getElementById(id); el.contentEditable = "true"; el.focus(); el.style.border = "2px dashed var(--station-red)"; el.onblur = function() { el.contentEditable = "false"; el.style.border = "none"; showToast("Saved!"); }; };
window.deleteDoc = function(col, docId) { if(isModerator && confirm("Delete?")) db.collection(col).doc(docId).delete(); }
function showToast(msg, type='success') { const t = document.createElement('div'); t.className = `toast`; if(type === 'error') t.style.background = 'var(--station-red)'; t.textContent = msg; document.getElementById("toast-container").appendChild(t); setTimeout(() => t.remove(), 3500); }