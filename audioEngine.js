/* ========================================================
   EUROPEAN TRAIN DRIVER - AUDIO & AI ANNOUNCER ENGINE
   ======================================================== */

const AudioEngine = {
    // 1. AI Voice Synthesizer (Text-To-Speech)
    speak: function(text) {
        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = 'en-GB'; 
            utterance.rate = 0.9;     
            utterance.pitch = 1.1;
            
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
            audioEl.currentTime = 0; 
            audioEl.play().catch(e => console.log("Audio play blocked by browser policies.", e));
        }
    }
};

window.AudioEngine = AudioEngine;