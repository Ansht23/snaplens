// Engine-independent rules shared by Lens Studio and the browser preview.
var clamp = function(x, a, b) { return Math.max(a, Math.min(b, x)); };
function Duel(random) {
    this.random = random || Math.random;
    this.best = 0; this.matchId = 0; this.phase = 'title'; this.time = 0;
    this.round = 1; this.wins = 0; this.losses = 0;
    this.hits = 0; this.enemyHits = 0; this.shots = 0; this.score = 0;
    this.hp = 4; this.enemyHp = 4; this.enemyX = 0;
    this.hidden = false; this.enemyHidden = false; this.aiming = false;
    this.power = 0; this.aimX = 0; this.reload = 0; this.balls = [];
    this.notice = ''; this.noticeTime = 0; this.noticeId = 0; this.paused = false;
    this.throwFlash = 0; this.enemyThrowFlash = 0; this.warning = 0;
}
Duel.prototype.start = function() {
    this.matchId++; this.round = 1; this.wins = 0; this.losses = 0;
    this.hits = 0; this.enemyHits = 0; this.shots = 0; this.score = 0;
    this.paused = false; this.resetRound();
};
Duel.prototype.resetRound = function() {
    this.hp = 4; this.enemyHp = 4; this.balls = []; this.hidden = false;
    this.enemyHidden = false; this.aiming = false; this.power = 0; this.aimX = 0;
    this.reload = 0; this.phase = 'ready'; this.phaseTime = 1.2;
    this.enemyX = 0; this.coverTime = 2.3; this.attackTime = 3.4;
    this.warning = 0; this.throwFlash = 0; this.enemyThrowFlash = 0;
    this.announce('READY?', 'ready');
};
Duel.prototype.announce = function(message, kind) {
    this.notice = message; this.noticeKind = kind; this.noticeTime = 1.05; this.noticeId++;
};
Duel.prototype.setHidden = function(value) {
    this.hidden = !!value && this.phase === 'playing' && !this.paused;
    if (this.hidden) this.cancelAim();
};
Duel.prototype.beginAim = function(x, y) {
    if (this.phase !== 'playing' || this.paused || this.hidden || this.reload > 0) return false;
    this.startX = x; this.startY = y; this.power = 0; this.aimX = 0; this.aiming = true;
    return true;
};
Duel.prototype.moveAim = function(x, y) {
    if (!this.aiming) return;
    this.power = clamp((y-this.startY)/145, 0, 1);
    this.aimX = clamp((this.startX-x)*.65, -82, 82);
};
Duel.prototype.cancelAim = function() { this.aiming = false; this.power = 0; };
Duel.prototype.release = function() {
    if (!this.aiming) return false;
    var power = this.power, x = this.aimX; this.cancelAim();
    if (this.phase !== 'playing' || this.paused || this.hidden || this.reload > 0 || power < .12) return false;
    this.shots++; this.reload = .8; this.throwFlash = .35;
    this.balls.push({ side: 'you', t: 0, duration: .9, x: x, power: power });
    return true;
};
Duel.prototype.enemyFire = function() {
    this.enemyHidden = false; this.coverTime = .65; this.enemyThrowFlash = .35;
    this.balls.push({ side: 'opponent', t: 0, duration: 1.05, fromX: this.enemyX,
        x: (this.random()-.5)*68, power: .7 });
    this.attackTime = 2.9 + this.random()*1.4 - (this.round-1)*.18;
    this.warning = 0;
};
Duel.prototype.finishRound = function(won) {
    if (this.phase !== 'playing') return;
    if (won) this.wins++; else this.losses++;
    this.roundWon = won; this.phase = 'roundEnd'; this.phaseTime = 1.8;
    this.hidden = false; this.cancelAim(); this.balls = []; this.warning = 0;
    this.announce(won ? 'ROUND WON!' : 'ROUND LOST', won ? 'roundWin' : 'roundLoss');
};
Duel.prototype.resolve = function(ball) {
    if (this.phase !== 'playing') return;
    if (ball.side === 'you') {
        if (ball.power < .53) { this.announce('HIT THE DRUM!', 'blocked'); return; }
        if (ball.power > .84 || Math.abs(ball.x-this.enemyX) > 24) { this.announce('JUST MISSED!', 'miss'); return; }
        if (this.enemyHidden) { this.announce('THEY DUCKED!', 'blocked'); return; }
        this.enemyHp--; this.hits++; this.score = this.hits*300;
        this.announce('NICE SHOT!', 'hit');
        if (this.enemyHp <= 0) this.finishRound(true);
    } else {
        if (this.hidden) { this.announce('SAFE BEHIND COVER!', 'dodge'); return; }
        if (Math.abs(ball.x) > 27) { this.announce('THEY MISSED!', 'dodge'); return; }
        this.hp--; this.enemyHits++; this.announce('BONK!', 'hurt');
        if (this.hp <= 0) this.finishRound(false);
    }
};
Duel.prototype.tick = function(dt) {
    if (this.paused || !isFinite(dt) || dt <= 0) return;
    var remaining = Math.min(dt, .25);
    while (remaining > 0) { var step = Math.min(remaining, .025); this.step(step); remaining -= step; }
};
Duel.prototype.step = function(dt) {
    this.time += dt; this.noticeTime = Math.max(0, this.noticeTime-dt);
    this.throwFlash = Math.max(0, this.throwFlash-dt); this.enemyThrowFlash = Math.max(0, this.enemyThrowFlash-dt);
    if (this.phase === 'ready' || this.phase === 'roundEnd') {
        this.phaseTime -= dt;
        if (this.phaseTime <= 0) {
            if (this.phase === 'ready') { this.phase = 'playing'; this.announce('GO!', 'ready'); }
            else if (this.wins === 2 || this.losses === 2) {
                this.phase = this.wins === 2 ? 'won' : 'lost'; this.best = Math.max(this.best, this.score);
            } else { this.round++; this.resetRound(); }
        }
        return;
    }
    if (this.phase !== 'playing') return;
    this.reload = Math.max(0, this.reload-dt);
    this.enemyX = Math.sin(this.time*.7)*17;
    this.coverTime -= dt; this.attackTime -= dt;
    if (this.coverTime <= 0) {
        this.enemyHidden = !this.enemyHidden;
        this.coverTime = this.enemyHidden ? .65+this.random()*.4 : 1.7+this.random()*.8;
    }
    this.warning = this.attackTime < .65 ? .65-this.attackTime : 0;
    if (this.warning > 0) this.enemyHidden = false;
    if (this.attackTime <= 0) this.enemyFire();
    for (var i = this.balls.length-1; i >= 0; i--) {
        var ball = this.balls[i]; ball.t += dt;
        if (ball.t >= ball.duration) {
            this.balls.splice(i, 1); this.resolve(ball);
            if (this.phase !== 'playing') break;
        }
    }
};
Duel.prototype.accuracy = function() { return this.shots ? Math.round(this.hits/this.shots*100) : 0; };
function flightPoint(ball, progress) {
    var t = progress === undefined ? clamp(ball.t/ball.duration, 0, 1) : progress;
    var fromY = ball.side === 'you' ? 550 : 331;
    var toY = ball.side === 'you' ? 331+(.70-ball.power)*330 : 550;
    var fromX = ball.side === 'you' ? 10 : ball.fromX;
    return { x: fromX+(ball.x-fromX)*t, y: fromY+(toY-fromY)*t-Math.sin(Math.PI*t)*120,
        scale: ball.side === 'you' ? 1-t*.62 : .38+t*.62 };
}
exports.Duel = Duel; exports.flightPoint = flightPoint;
