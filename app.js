const firebaseConfig = {
    apiKey: "AIzaSyBVfXUExG5FwLQiL1xFmfgQeeDFZKvG-P8", 
    authDomain: "european-train-driver.firebaseapp.com",
    projectId: "european-train-driver",
    storageBucket: "european-train-driver.firebasestorage.app",
    messagingSenderId: "404956976500",
    appId: "1:404956976500:web:df8313ba63284d1cdf4821"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();

let isModerator = false;
let videos = [];
let activeCategory = "All";
let searchQuery = "";
let watchLaterList = JSON.parse(localStorage.getItem('etd_watch_later')) || [];
let currentCommentDocId = null; 

const videoFeed = document.getElementById("video-feed");
videoFeed.innerHTML = `<div class="skeleton-card"></div><div class="skeleton-card"></div>`;

// RAILWAY CLOCK
function updateClock() {
    const now = new Date();
    document.getElementById('live-clock').textContent = now.toLocaleTimeString('en-GB');
}
setInterval(updateClock, 1000);
updateClock();

// FIRESTORE LISTENER
db.collection("videos").orderBy("timestamp", "desc").onSnapshot((snapshot) => {
    videos = [];
    snapshot.forEach((doc) => { videos.push({ id: doc.id, ...doc.data() }); });
    renderVideos();
});

// AUTH STATE
auth.onAuthStateChanged((user) => {
    isModerator = !!user;
    const modBtn = document.getElementById("mod-btn");
    const modPanel = document.getElementById("mod-panel");
    
    modBtn.textContent = isModerator ? "🔓 Logout (Mod)" : "🔒 Moderator";
    if (isModerator) modPanel.classList.add("show");
    else modPanel.classList.remove("show");
    
    renderVideos();
});

// LOGIN ACTION
document.getElementById("submit-login-btn").addEventListener("click", () => {
    const email = document.getElementById("mod-email").value.trim();
    const pass = document.getElementById("mod-pass").value.trim();
    
    if(!email || !pass) {
        showToast("Enter email and password!", "warning");
        return;
    }

    auth.signInWithEmailAndPassword(email, pass).then(() => {
        document.getElementById('login-modal').classList.remove('show');
        document.getElementById("mod-email").value = "";
        document.getElementById("mod-pass").value = "";
        showToast("Welcome back, Dispatcher!", "success");
    }).catch((error) => {
        console.error("Firebase Login Error:", error);
        showToast("Login Error: " + error.message, "error");
    });
});

// MODALS
document.getElementById("mod-btn").addEventListener("click", () => {
    if (isModerator) {
        auth.signOut().then(() => showToast("Logged out of the system."));
    } else {
        document.getElementById('login-modal').classList.add('show');
    }
});

document.getElementById("btn-close-login").addEventListener("click", () => {
    document.getElementById('login-modal').classList.remove('show');
});

document.getElementById("btn-close-theater").addEventListener("click", () => {
    document.getElementById("theater-iframe").src = ""; 
    document.getElementById("theater-modal").classList.remove('show');
});

document.getElementById("btn-close-comments").addEventListener("click", () => {
    document.getElementById('comments-modal').classList.remove('show'); 
    document.getElementById('comment-name').value = "";
    document.getElementById('comment-text').value = "";
});

// ADD NEW ROUTE
document.getElementById("publish-btn").addEventListener("click", async () => {
    if (!isModerator) return;
    const urlVal = document.getElementById("video-url").value.trim();
    const catVal = document.getElementById("video-category").value;
    const ytId = urlVal.match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|v=)([^#&?]*).*/)?.[2];
    
    if (!ytId) {
        showToast("❌ Invalid YouTube link!", "error");
        return;
    }

    try {
        const res = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(urlVal)}`);
        const data = await res.json();
        db.collection("videos").add({
            title: data.title || "ETD Cab Ride", videoId: ytId, category: catVal,
            likes: 0, views: 0, comments: [], featured: false,
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
        document.getElementById("video-url").value = "";
        showToast("Route successfully added to the network!", "success");
    } catch (err) { 
        showToast("Error adding route.", "error"); 
    }
});

// VIDEO CONTROLS
document.getElementById("video-feed").addEventListener("click", (e) => {
    const target = e.target;
    const thumb = target.closest(".preview-thumb");
    
    if (thumb) {
        const videoId = thumb.getAttribute("data-videoid");
        const docId = thumb.getAttribute("data-docid");
        const views = parseInt(thumb.getAttribute("data-views")) || 0;
        
        db.collection("videos").doc(docId).update({ views: views + 1 });
        document.getElementById("theater-iframe").src = `https://www.youtube.com/embed/${videoId}?autoplay=1`;
        document.getElementById("theater-modal").classList.add('show');
        return;
    }

    if (target.classList.contains("btn-like")) {
        db.collection("videos").doc(target.dataset.docid).update({ likes: parseInt(target.dataset.likes) + 1 });
    } else if (target.classList.contains("btn-comment")) {
        currentCommentDocId = target.dataset.docid;
        const video = videos.find(v => v.id === currentCommentDocId);
        renderCommentsList(video.comments || []);
        document.getElementById('comments-modal').classList.add('show');
    } else if (target.classList.contains("btn-watch-later")) {
        const docId = target.dataset.docid;
        if(watchLaterList.includes(docId)) { 
            watchLaterList = watchLaterList.filter(id => id !== docId); 
            showToast("Removed from list", "warning"); 
        } else { 
            watchLaterList.push(docId); 
            showToast("Added to Watch Later", "success"); 
        }
        localStorage.setItem('etd_watch_later', JSON.stringify(watchLaterList)); 
        renderVideos();
    } else if (target.classList.contains("btn-delete") && confirm("Delete route? Are you sure?")) {
        db.collection("videos").doc(target.dataset.docid).delete();
    } else if (target.classList.contains("btn-feature")) {
        db.collection("videos").doc(target.dataset.docid).update({ featured: target.dataset.featured === "false" });
    }
});

// RENDER CARDS
function renderVideos() {
    videoFeed.innerHTML = "";
    document.getElementById("stat-videos").textContent = videos.length;
    document.getElementById("stat-views").textContent = videos.reduce((acc, item) => acc + (item.views || 0), 0);
    if (videos.length > 0) document.getElementById("ticker-latest").textContent = `LATEST: ${videos[0].title.toUpperCase()}`;

    let filtered = videos.filter(v => {
        const searchMatch = v.title.toLowerCase().includes(searchQuery.toLowerCase());
        if (activeCategory === "Watch Later") return watchLaterList.includes(v.id) && searchMatch;
        return (activeCategory === "All" || v.category === activeCategory) && searchMatch;
    });
    filtered.sort((a, b) => (b.featured === true) - (a.featured === true));

    if (filtered.length === 0) {
        videoFeed.innerHTML = `<div class="glass-panel empty-msg"><p>No available routes.</p></div>`;
        return;
    }

    filtered.forEach((item) => {
        const card = document.createElement("article");
        card.className = `video-card glass-panel ${item.featured ? "featured" : ""}`;

        const ribbon = item.featured ? `<div class="featured-ribbon"><span>⭐ Featured Route</span></div>` : "";
        const isWatchLater = watchLaterList.includes(item.id);
        const commentsCount = item.comments ? item.comments.length : 0;
        const modControls = isModerator ? `<button class="btn-icon btn-feature" data-docid="${item.id}" data-featured="${item.featured}">${item.featured ? "⭐ Unfeature" : "☆ Feature"}</button><button class="btn-icon btn-danger btn-delete" data-docid="${item.id}">Delete</button>` : "";

        card.innerHTML = `
            ${ribbon}
            <div class="preview-thumb" data-videoid="${item.videoId}" data-docid="${item.id}" data-views="${item.views || 0}">
                <img src="https://img.youtube.com/vi/${item.videoId}/hqdefault.jpg" alt="${item.title}">
                <div class="play-overlay-btn">▶</div>
            </div>
            <div class="card-body">
                <div class="card-meta"><span>📂 ${item.category} &nbsp;|&nbsp; 👁️ ${item.views || 0} Views</span></div>
                <h3>${item.title}</h3>
                <div class="card-footer">
                    <div class="btn-group">
                        <button class="btn-icon btn-like" data-docid="${item.id}" data-likes="${item.likes || 0}">👍 (${item.likes || 0})</button>
                        <button class="btn-icon btn-comment" data-docid="${item.id}">💬 (${commentsCount})</button>
                        <button class="btn-icon btn-watch-later" data-docid="${item.id}">${isWatchLater ? '➖' : '🕒'}</button>
                    </div>
                    <div class="btn-group">${modControls}</div>
                </div>
            </div>
        `;
        videoFeed.appendChild(card);
    });
}

// SUBMIT COMMENT
document.getElementById('submit-comment-btn').addEventListener('click', () => {
    if(!currentCommentDocId) return;
    const name = document.getElementById('comment-name').value.trim();
    const text = document.getElementById('comment-text').value.trim();
    
    if(!name || !text) {
        showToast("Enter name and report.", "warning");
        return;
    }

    db.collection('videos').doc(currentCommentDocId).update({ 
        comments: firebase.firestore.FieldValue.arrayUnion({ name, text }) 
    }).then(() => {
        document.getElementById('comment-name').value = "";
        document.getElementById('comment-text').value = "";
        showToast("Report successfully sent!", "success");
        const video = videos.find(v => v.id === currentCommentDocId);
        const updatedComments = [...(video.comments || []), { name, text }];
        renderCommentsList(updatedComments);
    });
});

function renderCommentsList(commentsArray) {
    const list = document.getElementById('comments-list');
    if(commentsArray.length === 0) { 
        list.innerHTML = '<p class="empty-msg">Channel is empty. Send the first report.</p>'; 
        return; 
    }
    list.innerHTML = commentsArray.map(c => `<div class="comment-item"><strong class="comment-author">${c.name}</strong><p class="comment-text">${c.text}</p></div>`).join('');
}

// UI TOAST
function showToast(msg, type='success') {
    const t = document.createElement('div'); t.className = `toast ${type}`; t.textContent = msg;
    document.getElementById("toast-container").appendChild(t);
    setTimeout(() => { t.style.animation = 'slideOutToast 0.4s forwards'; setTimeout(() => t.remove(), 400); }, 3000);
}

document.getElementById("category-tabs").addEventListener("click", (e) => {
    if (e.target.classList.contains("tab-btn")) {
        document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
        e.target.classList.add("active"); 
        activeCategory = e.target.getAttribute("data-cat"); 
        renderVideos();
    }
});
document.getElementById("search-box").addEventListener("input", (e) => { searchQuery = e.target.value; renderVideos(); });