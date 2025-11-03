/**
 * Memory Match Game Logic
 */
class MemoryMatchGame {
  constructor() {
    this.level = 1;
    this.score = 0;
    this.moves = 0;
    this.matchedPairs = 0;
    this.flippedCards = [];
    this.isProcessing = false;
    this.timerInterval = null;
    this.startTime = null;
    this.isPaused = false;
    
    // Emoji sets for different levels
    this.emojiSets = [
      ['🍎', '🍌', '🍇', '🍊', '🍓', '🍒', '🥝', '🍑'], // Level 1
      ['🐶', '🐱', '🐭', '🐹', '🐰', '🐻', '🐼', '🐨'], // Level 2
      ['⚽', '🏀', '🏈', '⚾', '🎾', '🏐', '🏉', '🎱'], // Level 3
    ];
    
    this.initElements();
    this.attachEventListeners();
    
    // Connect to Crystals API
    window.crystalsAPI.onSessionStart = () => this.startGame();
    window.crystalsAPI.onSessionPause = () => this.pauseGame();
    window.crystalsAPI.onSessionResume = () => this.resumeGame();
    window.crystalsAPI.onSessionEnd = () => this.endGame();
  }
  
  initElements() {
    this.boardElement = document.getElementById('gameBoard');
    this.scoreElement = document.getElementById('score');
    this.levelElement = document.getElementById('level');
    this.movesElement = document.getElementById('moves');
    this.timerElement = document.getElementById('timer');
    this.messageElement = document.getElementById('message');
    this.startBtn = document.getElementById('startBtn');
    this.newGameBtn = document.getElementById('newGameBtn');
  }
  
  attachEventListeners() {
    this.startBtn.addEventListener('click', () => {
      // In standalone mode (testing), start directly
      if (!window.crystalsAPI.isSessionActive) {
        this.startGame();
      }
    });
    
    this.newGameBtn.addEventListener('click', () => this.startGame());
  }
  
  startGame() {
    console.log('[Game] Starting game at level', this.level);
    
    this.moves = 0;
    this.matchedPairs = 0;
    this.flippedCards = [];
    this.isProcessing = false;
    this.isPaused = false;
    this.startTime = Date.now();
    
    this.startBtn.style.display = 'none';
    this.newGameBtn.style.display = 'none';
    this.messageElement.textContent = '';
    
    this.updateStats();
    this.createBoard();
    this.startTimer();
    
    // Notify parent app that game started
    if (window.crystalsAPI.isSessionActive) {
      window.crystalsAPI.notifyGameStart();
    }
    
    // Track game start event
    window.crystalsAPI.trackEvent('game_started', {
      level: this.level,
      timestamp: Date.now()
    });
  }
  
  createBoard() {
    // Get emojis for current level
    const emojiSet = this.emojiSets[Math.min(this.level - 1, this.emojiSets.length - 1)];
    
    // Create pairs and shuffle
    const cards = [...emojiSet, ...emojiSet]
      .sort(() => Math.random() - 0.5);
    
    // Clear board
    this.boardElement.innerHTML = '';
    
    // Create card elements
    cards.forEach((emoji, index) => {
      const card = document.createElement('div');
      card.className = 'card';
      card.dataset.id = index;
      card.dataset.emoji = emoji;
      
      card.innerHTML = `
        <div class="card-back">?</div>
        <div class="card-front">${emoji}</div>
      `;
      
      card.addEventListener('click', () => this.flipCard(card));
      this.boardElement.appendChild(card);
    });
  }
  
  flipCard(card) {
    if (this.isPaused || this.isProcessing || 
        card.classList.contains('flipped') || 
        card.classList.contains('matched') ||
        this.flippedCards.length >= 2) {
      return;
    }
    
    card.classList.add('flipped');
    this.flippedCards.push(card);
    
    if (this.flippedCards.length === 2) {
      this.moves++;
      this.updateStats();
      this.checkMatch();
    }
  }
  
  checkMatch() {
    this.isProcessing = true;
    const [card1, card2] = this.flippedCards;
    
    if (card1.dataset.emoji === card2.dataset.emoji) {
      // Match found!
      setTimeout(() => {
        card1.classList.add('matched');
        card2.classList.add('matched');
        this.matchedPairs++;
        this.score += 100 * this.level;
        this.updateStats();
        
        // Track match event
        window.crystalsAPI.trackEvent('pair_matched', {
          level: this.level,
          moves: this.moves,
          score: this.score
        });
        
        this.flippedCards = [];
        this.isProcessing = false;
        
        // Check if level complete
        if (this.matchedPairs === 8) {
          this.levelComplete();
        }
      }, 500);
    } else {
      // No match
      setTimeout(() => {
        card1.classList.remove('flipped');
        card2.classList.remove('flipped');
        this.flippedCards = [];
        this.isProcessing = false;
      }, 1000);
    }
  }
  
  levelComplete() {
    this.stopTimer();
    const timeBonus = Math.max(0, 300 - Math.floor((Date.now() - this.startTime) / 1000)) * 10;
    const moveBonus = Math.max(0, (20 - this.moves)) * 50;
    this.score += timeBonus + moveBonus;
    this.updateStats();
    
    // Track level completion
    window.crystalsAPI.trackEvent('level_completed', {
      level: this.level,
      moves: this.moves,
      score: this.score,
      time_bonus: timeBonus,
      move_bonus: moveBonus
    });
    
    this.messageElement.textContent = `🎉 Level ${this.level} Complete! +${timeBonus + moveBonus} bonus!`;
    
    if (this.level < 3) {
      setTimeout(() => {
        this.level++;
        this.startGame();
      }, 2000);
    } else {
      // Game complete!
      setTimeout(() => {
        this.gameComplete();
      }, 2000);
    }
  }
  
  gameComplete() {
    this.stopTimer();
    this.messageElement.textContent = '🏆 All Levels Complete!';
    this.newGameBtn.style.display = 'inline-block';
    
    const totalTime = Math.floor((Date.now() - this.startTime) / 1000);
    const gameData = {
      final_level: this.level,
      total_moves: this.moves,
      completion_time: totalTime,
      accuracy: this.matchedPairs > 0 ? (this.matchedPairs / this.moves * 100).toFixed(1) : 0
    };
    
    console.log('[Game] Game complete!', {
      score: this.score,
      level: this.level,
      gameData
    });
    
    // Report completion to parent app
    window.crystalsAPI.completeGame(this.score, this.level, gameData);
  }
  
  pauseGame() {
    this.isPaused = true;
    this.stopTimer();
    this.messageElement.textContent = '⏸️ Game Paused';
  }
  
  resumeGame() {
    this.isPaused = false;
    this.startTimer();
    this.messageElement.textContent = '';
  }
  
  endGame() {
    this.stopTimer();
    this.messageElement.textContent = 'Game Ended';
  }
  
  startTimer() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    
    this.timerInterval = setInterval(() => {
      if (!this.isPaused && this.startTime) {
        const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
        const minutes = Math.floor(elapsed / 60);
        const seconds = elapsed % 60;
        this.timerElement.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
      }
    }, 1000);
  }
  
  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }
  
  updateStats() {
    this.scoreElement.textContent = this.score;
    this.levelElement.textContent = this.level;
    this.movesElement.textContent = this.moves;
  }
}

// Initialize game when page loads
window.addEventListener('load', () => {
  console.log('[Game] Page loaded, initializing game...');
  window.memoryGame = new MemoryMatchGame();
});
