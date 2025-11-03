/**
 * Crystals Game API - Communication Bridge
 * This handles all communication between the game and the parent app
 */
class CrystalsGameAPI {
  constructor() {
    this.sessionId = null;
    this.userId = null;
    this.gameStartTime = null;
    this.isSessionActive = false;
    
    console.log('[CrystalsAPI] Initializing...');
    
    // Listen for messages from parent app
    window.addEventListener('message', this.handleAppMessage.bind(this));
    
    // Notify parent app that game is ready
    this.sendToApp('game:ready', {});
    console.log('[CrystalsAPI] Sent game:ready to parent');
  }
  
  handleAppMessage(event) {
    const message = event.data;
    
    // Validate message structure
    if (!message || !message.type || !message.payload) {
      return;
    }
    
    console.log('[CrystalsAPI] Received from parent:', message.type, message.payload);
    
    switch(message.type) {
      case 'session:start':
        this.sessionId = message.payload.sessionId;
        this.userId = message.payload.userId;
        this.gameStartTime = Date.now();
        this.isSessionActive = true;
        console.log('[CrystalsAPI] Session started:', this.sessionId);
        this.onSessionStart(message.payload.gameConfig);
        break;
        
      case 'session:pause':
        console.log('[CrystalsAPI] Session paused');
        this.onSessionPause();
        break;
        
      case 'session:resume':
        console.log('[CrystalsAPI] Session resumed');
        this.onSessionResume();
        break;
        
      case 'session:end':
        console.log('[CrystalsAPI] Session ended');
        this.isSessionActive = false;
        this.onSessionEnd();
        break;
    }
  }
  
  sendToApp(type, payload) {
    const message = {
      type: type,
      payload: payload,
      timestamp: Date.now()
    };
    
    console.log('[CrystalsAPI] Sending to parent:', type, payload);
    window.parent.postMessage(message, '*');
  }
  
  // Call this when game actually starts playing
  notifyGameStart() {
    this.sendToApp('game:start', {
      sessionId: this.sessionId
    });
  }
  
  // Call this to track game events (optional but recommended)
  trackEvent(eventType, data = {}) {
    if (!this.isSessionActive) return;
    
    this.sendToApp('game:event', {
      sessionId: this.sessionId,
      eventType: eventType,
      ...data
    });
  }
  
  // Call this when game is complete
  completeGame(score, level, gameData = {}) {
    if (!this.isSessionActive) {
      console.warn('[CrystalsAPI] Cannot complete game: session not active');
      return;
    }
    
    const timeElapsed = this.gameStartTime 
      ? Math.floor((Date.now() - this.gameStartTime) / 1000)
      : 0;
    
    console.log('[CrystalsAPI] Completing game:', { score, level, timeElapsed });
    
    this.sendToApp('game:complete', {
      sessionId: this.sessionId,
      score: score,
      level: level,
      timeElapsed: timeElapsed,
      gameData: gameData
    });
    
    this.isSessionActive = false;
  }
  
  // Call this on error
  reportError(errorMessage) {
    console.error('[CrystalsAPI] Error:', errorMessage);
    this.sendToApp('game:error', {
      error: errorMessage
    });
  }
  
  // Override these in your game
  onSessionStart(config) {
    console.log('[CrystalsAPI] onSessionStart - override this in your game');
  }
  
  onSessionPause() {
    console.log('[CrystalsAPI] onSessionPause - override this in your game');
  }
  
  onSessionResume() {
    console.log('[CrystalsAPI] onSessionResume - override this in your game');
  }
  
  onSessionEnd() {
    console.log('[CrystalsAPI] onSessionEnd - override this in your game');
  }
}

// Create global instance
window.crystalsAPI = new CrystalsGameAPI();
