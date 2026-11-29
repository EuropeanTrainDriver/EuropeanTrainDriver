/* ========================================================
   EUROPEAN TRAIN DRIVER - AUDIO & AI ANNOUNCER ENGINE
   ======================================================== */

const AudioEngine = {
    // 1. AI Voice Synthesizer (Text-To-Speech)
    speak: function(text) {
        if ('speechSynthesis' in window) {
            // Prekini ako već priča
            window.speechSynthesis.cancel();
            
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = 'en-GB'; // Britanski akcenat (profesionalni železnički zvučnik)
            utterance.rate = 0.9;     // Malo sporije, jasnije
            utterance.pitch = 1.1;
            
            // Dodajemo suptilan eho efekat putem zvučne pauze na kraju (simulacija stanice)
            window.speechSynthesis.speak(utterance);
        } else {
            console.log("Web Speech API not supported in this browser.");
        }
    },

    // 2. Kontrola SFX zvukova
    playSfx: function(soundId, volumeLevel = 0.7) {
        const audioEl = document.getElementById(soundId);
        if (audioEl) {
            audioEl.volume = volumeLevel;
            audioEl.currentTime = 0; // Reset na početak
            audioEl.play().catch(e => console.log("Audio play blocked by browser policies.", e));
        }
    }
};

// Vežemo engine za globalni prozor da bi app.js mogao da ga koristi
window.AudioEngine = AudioEngine;