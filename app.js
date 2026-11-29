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

// Generisanje Guest sesije za Live Radar
const sessionId = "GUEST_" + Math.random().toString(36).substr(2, 9);

// --- SUBSCRIBE SISTEM ---
db.collection("subscribers").onSnapshot((snapshot) => {
    const followerEl = document.getElementById('stat-followers');
    if(followerEl) {
        followerEl.textContent = snapshot.size; 
    }
});

document.getElementById("btn-follow-site")?.addEventListener("click", () => {
    document.getElementById("subscribe-modal").classList.add("show");
});

document.getElementById("btn-close-sub")?.addEventListener("click", () => {
    document.getElementById("subscribe-modal").classList.remove("show");
});

document.getElementById("btn-submit-sub")?.addEventListener("click", () => {
    const email = document.getElementById("sub-email").value.trim();
    if(email.includes("@") && email.includes(".")) {
        db.collection("subscribers").add({
            email: email,
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
        document.getElementById("sub-email").value = "";
        document.getElementById("subscribe-modal").classList.remove("show");
        showToast("Official Authorization Confirmed. Welcome Aboard!", "success");
    } else {
        showToast("ERROR: Invalid Email Format.", "error");
    }
});

// --- CAB SWITCHES LOGIC ---
let tunnelOn = false;
document.getElementById("btn-tunnel")?.addEventListener("click", (e) => {
    tunnelOn = !tunnelOn;
    if(tunnelOn) {
        document.body.classList.add("tunnel-mode");
        e.target.style.background = "var(--terminal-green)";
    } else {
        document.body.classList.remove("tunnel-mode");
        e.target.style.background = "transparent";
    }
});

let cabLightOn = false;
document.getElementById("btn-cab-light")?.addEventListener("click", (e) => {
    cabLightOn = !cabLightOn;
    if(cabLightOn) {
        document.body.classList.add("cab-light-active");
        e.target.style.background = "var(--terminal-green)";
    } else {
        document.body.classList.remove("cab-light-active");
        e.target.style.background = "transparent";
    }
});

let wipersOn = false;
document.getElementById("btn-wipers")?.addEventListener("click", (e) => {
    wipersOn = !wipersOn;
    const wiperContainer = document.getElementById("wiper-container");
    if(wipersOn) {
        wiperContainer.classList.add("wiping");
        e.target.style.background = "var(--terminal-green)";
    } else {
        wiperContainer.classList.remove("wiping");
        e.target.style.background = "transparent";
    }
});

let weatherOn = false;
document.getElementById("btn-weather")?.addEventListener("click", (e) => {
    weatherOn = !weatherOn;
    const overlay = document.getElementById("weather-overlay");
    if(weatherOn) {
        overlay.classList.add("raining");
        e.target.style.background = "var(--terminal-green)";
    } else {
        overlay.classList.remove("raining");
        e.target.style.background = "transparent";
    }
});

// --- LIVE CLOCK LOGIC ---
setInterval(() => {
    const clockEl = document.getElementById('dispatch-clock');
    if(clockEl) {
        const now = new Date();
        clockEl.textContent = now.toLocaleTimeString('en-GB', { hour12: false });
    }
}, 1000);

// --- DYNAMIC ADVANCED TELEMETRY (Brzinomer) ---
window.addEventListener('scroll', () => {
    if (emergencyActive) return; 

    const scrollTotal = document.documentElement.scrollHeight - window.innerHeight;
    const scrollPos = window.scrollY;
    
    if(scrollTotal > 0) {
        const scrollPercent = scrollPos / scrollTotal;
        const handle = document.getElementById('throttle-handle');
        if(handle) handle.style.top = `${scrollPercent * 90}%`; 
        
        let speed = Math.floor(scrollPercent * 330); 
        let traction = Math.floor(scrollPercent * 300); 
        
        const speedVal = document.getElementById('speed-val');
        const tractionVal = document.getElementById('traction-val');
        
        if(speedVal) {
            speedVal.textContent = speed.toString().padStart(3, '0');
            if (speed > 250) {
                speedVal.style.color = 'var(--station-red)';
                speedVal.style.textShadow = '0 0 10px var(--station-red)';
            } else if (speed > 160) {
                speedVal.style.color = 'var(--signal-yellow)';
                speedVal.style.textShadow = '0 0 10px var(--signal-yellow)';
            } else {
                speedVal.style.color = 'var(--terminal-green)';
                speedVal.style.textShadow = '0 0 10px var(--terminal-green)';
            }
        }
        
        if(tractionVal) {
            tractionVal.textContent = traction.toString().padStart(3, '0');
        }
    }
});

// SIFA Emergency Brake
document.getElementById("btn-emergency-brake")?.addEventListener("click", () => {
    if(emergencyActive) return;
    emergencyActive = true;
    
    const alarmAudio = document.getElementById("sound-alarm");
    if(alarmAudio) { alarmAudio.volume = 0.6; alarmAudio.play(); }

    document.getElementById("emergency-alarm").classList.add("active");
    
    const speedVal = document.getElementById("speed-val");
    const tractionVal = document.getElementById("traction-val");
    const brakeVal = document.getElementById("brake-val");
    
    if(speedVal) {
        speedVal.textContent = "000";
        speedVal.style.color = 'var(--station-red)';
        speedVal.style.textShadow = '0 0 15px var(--station-red)';
    }
    if(tractionVal) tractionVal.textContent = "000";
    
    if(brakeVal) {
        brakeVal.textContent = "0.0";
        brakeVal.style.color = 'var(--station-red)';
        brakeVal.style.textShadow = '0 0 10px var(--station-red)';
    }

    setTimeout(() => {
        emergencyActive = false;
        document.getElementById("emergency-alarm").classList.remove("active");
        if(brakeVal) {
            brakeVal.textContent = "5.0";
            brakeVal.style.color = 'var(--terminal-green)';
            brakeVal.style.textShadow = 'none';
        }
        window.dispatchEvent(new Event('scroll')); 
    }, 5000);
});

// --- MOBILE MENU LOGIC ---
const mobileBtn = document.getElementById('mobile-menu-toggle');
const navContent = document.getElementById('nav-content');
mobileBtn.addEventListener('click', () => {
    navContent.classList.toggle('show-mobile');
});

// --- BOOT SEQUENCE ---
window.addEventListener('load', () => {
    setTimeout(() => {
        document.getElementById('boot-status').textContent = "Connection Established. Welcome.";
        setTimeout(() => { document.getElementById('boot-sequence').classList.add('hidden'); }, 800);
    }, 1500);
});

// --- 🌟 GLOBAL RADIO LOGIC & VALIDATION (NAPREDNA POPRAVKA) ---
db.collection("settings").doc("radio").onSnapshot((doc) => {
    if(doc.exists) {
        const player = document.getElementById("station-radio");
        const newUrl = doc.data().url;
        
        if(player && newUrl && player.src !== newUrl) {
            // Prvo gasimo trenutni stream potpuno
            player.pause();
            player.removeAttribute('src'); 
            player.load();
            
            // Dodeljujemo novi URL
            player.src = newUrl;
            
            // Hvatamo grešku ako browser ne može da otvori link (CORS, pogrešan format)
            player.onerror = function() {
                showToast("GRESKA: Browser ne može da pusti ovaj radio link (Netačan format ili CORS).", "error");
            };

            // Pokušavamo da pripremimo plejer
            try {
                player.load(); 
                showToast("Radio Link Primljen. Klikni 'Play' dugme u plejeru.", "success");
            } catch (err) {
                console.error("Radio Load Error:", err);
            }
        }
    }
});

document.getElementById("set-radio-btn")?.addEventListener("click", () => {
    if (!isModerator) return;
    const url = document.getElementById("radio-url-input").value.trim();
    
    if (!url) {
        return;
    }
    
    // Obavezna provera HTTPS-a (CORS zaštita)
    if (url.startsWith("http://")) {
        showToast("UPOZORENJE: Link MORA početi sa 'https://' inače ga pretraživač blokira!", "error");
        return;
    }
    
    // Provera da li je korisnik greškom ubacio YouTube link
    if (url.includes("youtube.com") || url.includes("youtu.be")) {
        showToast("GRESKA: Youtube linkovi ovde NE RADE. Ubaci direktan stream (mp3/aac).", "error");
        return;
    }
    
    db.collection("settings").doc("radio").set({ url: url }).catch((error) => {
        showToast("Greška pri čuvanju u bazu: " + error.message, "error");
    });
    document.getElementById("radio-url-input").value = "";
});

// --- SFX AUDIO ENGINES ---
const audioChat = document.getElementById("sound-chat");
const audioHorn = document.getElementById("sound-horn");
const audioAnnounce = document.getElementById("sound-announce");

const pageLoadTime = Date.now();
db.collection("events").orderBy("timestamp", "desc").limit(1).onSnapshot((snapshot) => {
    snapshot.forEach((doc) => {
        const data = doc.data();
        if(data.timestamp && data.timestamp.toMillis() > pageLoadTime) {
            if(data.sound === "horn") { audioHorn.volume = 0.7; audioHorn.play(); }
            if(data.sound === "announce") { audioAnnounce.volume = 0.7; audioAnnounce.play(); }
        }
    });
});

document.getElementById("sfx-horn")?.addEventListener("click", () => {
    if(isModerator) db.collection("events").add({ sound: "horn", timestamp: firebase.firestore.FieldValue.serverTimestamp() });
});
document.getElementById("sfx-announce")?.addEventListener("click", () => {
    if(isModerator) db.collection("events").add({ sound: "announce", timestamp: firebase.firestore.FieldValue.serverTimestamp() });
});

// --- NAVIGATION ---
document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        document.querySelectorAll('.page-section').forEach(sec => sec.classList.remove('active-section'));
        document.getElementById(e.target.getAttribute('data-target')).classList.add('active-section');
        navContent.classList.remove('show-mobile');
    });
});

// --- AUTHENTICATION & SECURITY LOCKDOWN ---
auth.onAuthStateChanged((user) => {
    isModerator = !!user;
    document.getElementById("mod-btn").textContent = isModerator ? "🔓 Logout" : "🔒 Access";
    
    document.querySelectorAll('.mod-only-element').forEach(el => {
        if (isModerator) {
            el.style.setProperty('display', 'block', 'important');
        } else {
            el.style.setProperty('display', 'none', 'important');
        }
    });
});

document.getElementById("submit-login-btn").addEventListener("click", () => {
    auth.signInWithEmailAndPassword(document.getElementById("mod-email").value, document.getElementById("mod-pass").value)
    .then(() => {
        document.getElementById('login-modal').classList.remove('show');
        showToast("Authorization Granted.");
        setTimeout(() => location.reload(), 1000); 
    }).catch(err => showToast("Auth Failed: " + err.message, "error"));
});
document.getElementById("mod-btn").addEventListener("click", () => {
    if (isModerator) { 
        auth.signOut().then(() => {
            showToast("System Secured.");
            setTimeout(() => location.reload(), 1000);
        }); 
    }
    else document.getElementById('login-modal').classList.add('show');
});
document.getElementById("btn-close-login").addEventListener("click", () => document.getElementById('login-modal').classList.remove('show'));

// --- VIDEOS SYSTEM ---
let videos = [];
db.collection("videos").orderBy("timestamp", "desc").onSnapshot((snapshot) => {
    videos = [];
    let totalViews = 0;
    snapshot.forEach((doc) => { 
        videos.push({ id: doc.id, ...doc.data() }); 
        totalViews += (doc.data().views || 0);
    });
    document.getElementById("stat-videos").textContent = videos.length;
    document.getElementById("stat-views").textContent = totalViews;
    renderVideos();
});

document.getElementById("publish-btn")?.addEventListener("click", async () => {
    if (!isModerator) return;
    const urlVal = document.getElementById("video-url").value;
    const catVal = document.getElementById("video-category").value;
    const ytId = urlVal.match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|v=)([^#&?]*).*/)?.[2];
    
    if (!ytId) return showToast("Invalid YouTube link!", "error");
    try {
        const res = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(urlVal)}`);
        const data = await res.json();
        db.collection("videos").add({
            title: data.title || "ETD Operation", videoId: ytId, category: catVal, views: 0,
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        }).catch((error) => {
            showToast("Greška pri čuvanju videa: " + error.message, "error");
        });
        document.getElementById("video-url").value = "";
        showToast("Route added to Network!");
    } catch (err) { showToast("Error connecting to YT.", "error"); }
});

document.getElementById("category-tabs")?.addEventListener("click", (e) => {
    if (e.target.classList.contains("tab-btn")) {
        document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
        e.target.classList.add("active"); 
        activeCategory = e.target.getAttribute("data-cat"); 
        renderVideos();
    }
});

function renderVideos() {
    const feed = document.getElementById("video-feed");
    if(!feed) return;
    feed.innerHTML = "";
    
    const filteredVideos = videos.filter(v => activeCategory === "All" || v.category === activeCategory);
    
    filteredVideos.forEach((item, index) => {
        const card = document.createElement("div");
        card.className = `video-card`;
        
        card.innerHTML = `
            <div class="preview-thumb" onclick="openTheater('${item.videoId}', '${item.id}', ${item.views})">
                <img src="https://img.youtube.com/vi/${item.videoId}/hqdefault.jpg" alt="thumbnail">
                <div class="play-overlay-btn">▶</div>
            </div>
            <div class="card-body">
                <div class="card-meta">${item.category} • 👁️ ${item.views || 0}</div>
                <h3>${item.title}</h3>
                ${isModerator ? `<button class="btn-secondary" style="width:100%; border-color:#dc2626; color:#dc2626; margin-top:10px;" onclick="deleteDoc('videos', '${item.id}')">Revoke Data</button>` : ""}
            </div>
        `;
        feed.appendChild(card);
    });
}

// CINEMATIC THEATER LOGIC WITH GLITCH
window.openTheater = function(videoId, docId, currentViews) {
    db.collection("videos").doc(docId).update({ views: currentViews + 1 });
    
    const modal = document.getElementById("theater-modal");
    document.getElementById("theater-iframe").src = `https://www.youtube.com/embed/${videoId}?autoplay=1&modestbranding=1`;
    
    modal.classList.add('show', 'connecting');
    setTimeout(() => {
        modal.classList.remove('connecting');
    }, 1200);
};

document.getElementById("btn-close-theater").addEventListener("click", () => {
    document.getElementById("theater-iframe").src = ""; 
    document.getElementById("theater-modal").classList.remove('show');
});

// --- TIMETABLE SYSTEM ---
db.collection("timetable").orderBy("time", "asc").onSnapshot((snapshot) => {
    const list = document.getElementById("schedule-list");
    if(!list) return;
    list.innerHTML = "";
    snapshot.forEach((doc) => {
        const item = doc.data();
        const d = new Date(item.time);
        const timeStr = d.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        const dateStr = d.toLocaleDateString();
        const now = new Date();
        let status = "SCHEDULED";
        let statusClass = "";
        if(d < now) { status = "DEPARTED"; statusClass = "status-on-time"; }
        const modDel = isModerator ? `<button onclick="deleteDoc('timetable', '${doc.id}')" style="background:none; border:none; color:var(--station-red); font-size:1.2rem; cursor:pointer; margin-left:15px;">✖</button>` : "";
        list.innerHTML += `<div class="schedule-row"><span>${dateStr} ${timeStr}</span><span>${item.route}</span><span class="${statusClass} hide-mobile">${status} ${modDel}</span></div>`;
    });
});

document.getElementById("add-schedule-btn")?.addEventListener("click", () => {
    if (!isModerator) return;
    const route = document.getElementById("route-name").value;
    const time = document.getElementById("route-time").value;
    if(route && time) {
        db.collection("timetable").add({ route, time });
        document.getElementById("route-name").value = "";
        showToast("Schedule uploaded!");
        
        if(window.AudioEngine) {
            window.AudioEngine.speak("Attention please. A new route to " + route + " has been officially authorized by dispatch.");
        }
    }
});

// --- GALLERY ---
db.collection("gallery").orderBy("timestamp", "desc").onSnapshot((snapshot) => {
    const grid = document.getElementById("image-gallery-grid");
    if(!grid) return;
    grid.innerHTML = "";
    snapshot.forEach((doc) => { 
        const item = doc.data();
        grid.innerHTML += `
            <div class="gallery-item" style="padding: 1rem;">
                <img src="${item.url}" alt="Gallery" style="border-radius: 4px; width: 100%; aspect-ratio: 16/9; object-fit: cover;">
                ${isModerator ? `<button class="btn-secondary" style="margin-top:10px; width:100%; border-color:#dc2626; color:#dc2626;" onclick="deleteDoc('gallery', '${doc.id}')">Erase File</button>` : ""}
            </div>
        `;
    });
});

document.getElementById("add-image-btn")?.addEventListener("click", () => {
    if (!isModerator) return;
    const url = document.getElementById("image-url").value.trim();
    if(url) {
        db.collection("gallery").add({ url: url, timestamp: firebase.firestore.FieldValue.serverTimestamp() });
        document.getElementById("image-url").value = "";
        showToast("Image stored!");
    }
});

// --- PRESENCE SYSTEM ---
function updateGlobalPresence() {
    const id = currentUserNick || sessionId;
    db.collection("presence").doc(id).set({ 
        lastActive: Date.now(), 
        isMod: isModerator,
        isGuest: !currentUserNick 
    });
}

setInterval(updateGlobalPresence, 60000);
updateGlobalPresence();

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
    } else {
        chatInput.disabled = true; sendBtn.disabled = true;
        if(license) license.classList.add("hidden-for-users");
    }
    updateGlobalPresence();
});

setInterval(() => {
    const fiveMinsAgo = Date.now() - 300000;
    db.collection("presence").where("lastActive", ">", fiveMinsAgo).onSnapshot((snapshot) => {
        
        const statOnline = document.getElementById("stat-online");
        if(statOnline) { statOnline.textContent = snapshot.size; }

        const list = document.getElementById("online-users-list");
        if(list) {
            list.innerHTML = "";
            snapshot.forEach(doc => {
                const data = doc.data();
                if(!data.isGuest) { 
                    const modClass = data.isMod ? "mod-online" : "";
                    list.innerHTML += `<li class="online-user ${modClass}" onclick="mentionUser('${doc.id}')">${doc.id}</li>`;
                }
            });
        }
    });
}, 5000);

// --- CHAT MESSAGES LOGIC ---
let initialLoad = true;
db.collection("chat").orderBy("timestamp", "desc").limit(50).onSnapshot((snapshot) => {
    const chatBox = document.getElementById("chat-messages");
    if(!chatBox) return;
    chatBox.innerHTML = "";
    const msgs = [];
    snapshot.forEach(doc => msgs.unshift(doc.data())); 
    msgs.forEach(msg => {
        const isModMsg = msg.isMod ? "mod-msg" : "";
        chatBox.innerHTML += `<div class="chat-msg ${isModMsg}"><span class="nick">${msg.nick}:</span><span class="text">${msg.text}</span></div>`;
    });
    chatBox.scrollTop = chatBox.scrollHeight;
    if(!initialLoad && msgs.length > 0) { audioChat.volume = 0.5; audioChat.play().catch(e => {}); }
    initialLoad = false;
}, (error) => {
    console.error("Chat greška: ", error);
});

document.getElementById("send-chat-btn")?.addEventListener("click", () => {
    const text = document.getElementById("chat-input").value.trim();
    if(text && currentUserNick) {
        db.collection("chat").add({ nick: currentUserNick, text, isMod: isModerator, timestamp: firebase.firestore.FieldValue.serverTimestamp() })
        .then(() => {
            document.getElementById("chat-input").value = "";
            updateGlobalPresence();
        })
        .catch((error) => {
            showToast("Greška pri slanju poruke: Nisu otključana pravila u Firebase bazi!", "error");
        });
    }
});

document.querySelectorAll(".emoji").forEach(emoji => {
    emoji.addEventListener("click", (e) => {
        if(currentUserNick) document.getElementById("chat-input").value += e.target.textContent;
    });
});

window.mentionUser = function(nick) {
    if(!currentUserNick) return showToast("Set Call Sign first!", "warning");
    const input = document.getElementById("chat-input");
    input.value += `@${nick} `; input.focus();
};

window.editPage = function(elementId) {
    if (!isModerator) return;
    const el = document.getElementById(elementId);
    el.contentEditable = "true"; el.focus();
    el.style.border = "2px dashed var(--station-red)";
    showToast("System Edit active. Click outside to compile.", "warning");
    el.onblur = function() { el.contentEditable = "false"; el.style.border = "none"; showToast("System Document compiled!"); };
};

window.deleteDoc = function(collection, docId) {
    if (!isModerator) return;
    if(confirm("Confirm permanent deletion of network asset?")) db.collection(collection).doc(docId).delete();
}

function showToast(msg, type='success') {
    const t = document.createElement('div'); t.className = `toast`; 
    if(type === 'error') t.style.background = 'var(--station-red)';
    t.textContent = msg;
    document.getElementById("toast-container").appendChild(t);
    setTimeout(() => { t.remove(); }, 3500);
}