function HTMLActuator() {
  this.tileContainer    = document.querySelector(".tile-container");
  this.scoreContainer   = document.querySelector(".score-container");
  this.bestContainer    = document.querySelector(".best-container");
  this.messageContainer = document.querySelector(".game-message");

  this.score = 0;
  // Rogue popup / warning UI
  this.rogueOverlay = document.querySelector('.rogue-overlay');
  this.warningTint = document.querySelector('.warning-tint');
  this.rogueWarningLevel = 0;
  this._bindRogueButtons();
}

HTMLActuator.prototype._bindRogueButtons = function () {
  var self = this;
  if (!this.rogueOverlay) return;
  var corrects = this.rogueOverlay.querySelectorAll('.rogue-btn.correct');
  var wrong = this.rogueOverlay.querySelector('.rogue-btn.wrong');

  Array.prototype.forEach.call(corrects, function (btn) {
    btn.addEventListener('click', function () {
      self.hideRoguePopup(true);
    });
  });

  if (wrong) {
    wrong.addEventListener('click', function () {
      self.hideRoguePopup(false);
    });
  }
};

HTMLActuator.prototype.showRoguePopup = function () {
  if (!this.rogueOverlay) return;
  window.roguePopupVisible = true;
  this.rogueOverlay.style.display = 'flex';
};

HTMLActuator.prototype.hideRoguePopup = function (answeredCorrect) {
  var self = this;
  if (!this.rogueOverlay) return;
  this.rogueOverlay.style.display = 'none';
  window.roguePopupVisible = false;

  if (answeredCorrect) {
    // reset warning and notify game manager
    this.setWarningLevel(0);
    if (window.gameManager && typeof window.gameManager.resetRogueCounter === 'function') {
      window.gameManager.resetRogueCounter();
    }
  } else {
    // increase warning, then re-show after a short delay until correct answer
    this.incrementWarningLevel();
    setTimeout(function () {
      self.showRoguePopup();
    }, 650);
  }
};

HTMLActuator.prototype.incrementWarningLevel = function () {
  this.rogueWarningLevel = Math.min(10, this.rogueWarningLevel + 1);
  // Make tint stronger: map level to alpha
  var alpha = Math.min(0.85, 0.08 * this.rogueWarningLevel);
  if (this.warningTint) {
    this.warningTint.style.display = 'block';
    this.warningTint.style.backgroundColor = 'rgba(255,0,0,' + alpha + ')';
    // small shake to draw attention
    var container = document.querySelector('.container');
    if (container) {
      container.classList.remove('warning-shake');
      // trigger reflow
      void container.offsetWidth;
      container.classList.add('warning-shake');
    }
  }
};

HTMLActuator.prototype.setWarningLevel = function (level) {
  this.rogueWarningLevel = Math.max(0, Math.min(10, level));
  var alpha = Math.min(0.85, 0.08 * this.rogueWarningLevel);
  if (this.warningTint) {
    if (this.rogueWarningLevel === 0) {
      this.warningTint.style.display = 'none';
      this.warningTint.style.backgroundColor = '';
    } else {
      this.warningTint.style.display = 'block';
      this.warningTint.style.backgroundColor = 'rgba(255,0,0,' + alpha + ')';
    }
  }
};

// Show a colorful floating danmaku-like message.
// kind: 'small' or 'big' (affects size). count: number of messages to spawn (for multi-side).
HTMLActuator.prototype.showDanmaku = function (text, kind, count) {
  if (!text) return;
  count = count || 1;
  kind = kind || 'small';
  var colors = ['#ff3b3b','#ff8a00','#ffd400','#7bed9f','#18dcff','#7f5af0','#ff6bcb'];

  for (var i = 0; i < count; i++) {
    (function(i){
      var el = document.createElement('div');
      el.className = 'danmaku danmaku-' + kind;
      el.textContent = text;
      // choose color
      el.style.color = colors[Math.floor(Math.random()*colors.length)];
      // random font size larger than normal
      var baseSize = (kind === 'big') ? 32 : 24;
      var size = baseSize + Math.floor(Math.random()*6);
      el.style.fontSize = size + 'px';
      // bold font for better visibility
      el.style.fontWeight = 'bold';

      // Always use right edge for horizontal floating from right to left
      var edge = 'right';

      document.body.appendChild(el);

      // Set initial position from right edge - 调整初始位置，让弹幕更靠近屏幕右侧
      el.style.position = 'fixed';
      el.style.right = '0px';
      el.style.top = (60 + Math.random()*(window.innerHeight-180)) + 'px';
      el.style.zIndex = '1000';
      el.style.whiteSpace = 'nowrap';
      el.style.pointerEvents = 'none';

      // Set initial opacity and animation
      el.style.opacity = '0';
      var animationDuration = 5 + Math.random() * 2;
      
      // small delay for stagger
      setTimeout(function () {
        el.style.opacity = '1';
        el.style.transition = `all ${animationDuration}s linear`;
        
        // Animate from right to left
        el.style.right = (window.innerWidth + 100) + 'px';
      }, 60 * i);

      // remove after animation
      setTimeout(function () {
        try { document.body.removeChild(el); } catch(e){}
      }, (animationDuration * 1000) + (60 * i));
    })(i);
  }
};

HTMLActuator.prototype.actuate = function (grid, metadata) {
  var self = this;

  window.requestAnimationFrame(function () {
    self.clearContainer(self.tileContainer);

    grid.cells.forEach(function (column) {
      column.forEach(function (cell) {
        if (cell) {
          self.addTile(cell);
        }
      });
    });

    self.updateScore(metadata.score);
    self.updateBestScore(metadata.bestScore);

    if (metadata.terminated) {
      if (metadata.over) {
        self.message(false); // You lose
      } else if (metadata.won) {
        self.message(true); // You win!
      }
    }

  });
};

// Continues the game (both restart and keep playing)
HTMLActuator.prototype.continueGame = function () {
  this.clearMessage();
};

HTMLActuator.prototype.clearContainer = function (container) {
  while (container.firstChild) {
    container.removeChild(container.firstChild);
  }
};

HTMLActuator.prototype.addTile = function (tile) {
  var self = this;

  var wrapper   = document.createElement("div");
  var inner     = document.createElement("div");
  var position  = tile.previousPosition || { x: tile.x, y: tile.y };
  var positionClass = this.positionClass(position);

  // We can't use classlist because it somehow glitches when replacing classes
  var classes = ["tile", "tile-" + tile.value, positionClass];

  if (tile.value > 2048) classes.push("tile-super");

  this.applyClasses(wrapper, classes);

  inner.classList.add("tile-inner");
  inner.textContent = tile.value;

  if (tile.previousPosition) {
    // Make sure that the tile gets rendered in the previous position first
    window.requestAnimationFrame(function () {
      classes[2] = self.positionClass({ x: tile.x, y: tile.y });
      self.applyClasses(wrapper, classes); // Update the position
    });
  } else if (tile.mergedFrom) {
    classes.push("tile-merged");
    this.applyClasses(wrapper, classes);

    // Render the tiles that merged
    tile.mergedFrom.forEach(function (merged) {
      self.addTile(merged);
    });
  } else {
    classes.push("tile-new");
    this.applyClasses(wrapper, classes);
  }

  // Add the inner part of the tile to the wrapper
  wrapper.appendChild(inner);

  // Put the tile on the board
  this.tileContainer.appendChild(wrapper);
};

HTMLActuator.prototype.applyClasses = function (element, classes) {
  element.setAttribute("class", classes.join(" "));
};

HTMLActuator.prototype.normalizePosition = function (position) {
  return { x: position.x + 1, y: position.y + 1 };
};

HTMLActuator.prototype.positionClass = function (position) {
  position = this.normalizePosition(position);
  return "tile-position-" + position.x + "-" + position.y;
};

HTMLActuator.prototype.updateScore = function (score) {
  this.clearContainer(this.scoreContainer);

  var difference = score - this.score;
  this.score = score;

  this.scoreContainer.textContent = this.score;

  if (difference > 0) {
    var addition = document.createElement("div");
    addition.classList.add("score-addition");
    addition.textContent = "+" + difference;

    this.scoreContainer.appendChild(addition);
  }
};

HTMLActuator.prototype.updateBestScore = function (bestScore) {
  this.bestContainer.textContent = bestScore;
};

HTMLActuator.prototype.message = function (won) {
  var type    = won ? "game-won" : "game-over";
  var message = won ? "You win!" : "Game over!";

  this.messageContainer.classList.add(type);
  this.messageContainer.getElementsByTagName("p")[0].textContent = message;
};

HTMLActuator.prototype.clearMessage = function () {
  // IE only takes one value to remove at a time.
  this.messageContainer.classList.remove("game-won");
  this.messageContainer.classList.remove("game-over");
};
