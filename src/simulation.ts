export interface LawState {
  law01_meteor: boolean;       // 法案 01《谎言税与天降陨石》
  law02_richest_exec: boolean; // 法案 02《最富者死刑》
  law03_member_witch: boolean; // 法案 03《尊贵会员猎巫》
}

export type DeathCause = 'meteor' | 'gallows' | 'witch_stampede' | 'poverty' | null;

export interface Agent {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  gold: number;
  secret_gold: number;
  lying_tendency: number;
  fear: number;
  is_member: boolean;
  is_alive: boolean;
  white_glove_id: string | null;
  bubble_text: string | null;
  bubble_ttl: number;
  recent_lied: number;
  death_cause: DeathCause;
  generation_born: number;
}

export type LinkKind = 'honest' | 'deception' | 'secret' | 'witch';

export interface TradeLink {
  fromId: string;
  toId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: LinkKind;
  ttl: number;
  maxTtl: number;
  label?: string;
}

export interface MeteorCrater {
  x: number;
  y: number;
  radius: number;
  sector: string;
  createdRound: number;
}

export interface MeteorExplosion {
  x: number;
  y: number;
  sector: string;
  casualties: number;
  timer: number;
  maxTimer: number;
  particles: Array<{
    dx: number;
    dy: number;
    vx: number;
    vy: number;
    size: number;
    color: string;
  }>;
}

export interface GallowsAnimation {
  victimId: string;
  goldSeized: number;
  timer: number;
  maxTimer: number;
}

export type LogCategory =
  | 'deception'
  | 'honest'
  | 'disaster'
  | 'execution'
  | 'secret'
  | 'member'
  | 'evolution'
  | 'god';

export interface SimLogEntry {
  id: number;
  timestamp: string;
  round: number;
  category: LogCategory;
  message: string;
}

export interface Landmark {
  id: 'lodge' | 'gallows' | 'exchange' | 'shelter';
  code: string;
  name: string;
  cnName: string;
  x: number;
  y: number;
  sector: string;
}

export interface PopulationBreakdown {
  compliant: number;
  exploiter: number;
  outOfLoop: number;
  aliveCount: number;
  memberCount: number;
}

export const WORLD_WIDTH = 1000;
export const WORLD_HEIGHT = 680;
export const AGENT_COUNT = 40;

export const LANDMARKS: Record<Landmark['id'], Landmark> = {
  lodge: {
    id: 'lodge',
    code: 'BLD-01',
    name: 'LODGE GATE',
    cnName: '大宅门',
    x: 500,
    y: 120,
    sector: 'C-1',
  },
  gallows: {
    id: 'gallows',
    code: 'BLD-02',
    name: 'THE GALLOWS',
    cnName: '断头台',
    x: 235,
    y: 305,
    sector: 'B-3',
  },
  exchange: {
    id: 'exchange',
    code: 'BLD-03',
    name: 'EXCHANGE',
    cnName: '交易所',
    x: 765,
    y: 305,
    sector: 'E-3',
  },
  shelter: {
    id: 'shelter',
    code: 'BLD-04',
    name: 'SHELTER BUNKER',
    cnName: '避难所',
    x: 500,
    y: 535,
    sector: 'D-4',
  },
};

export const ANCIENT_TREES: Array<{ x: number; y: number; scale: number }> = [
  { x: 120, y: 135, scale: 1.1 },
  { x: 165, y: 175, scale: 0.85 },
  { x: 855, y: 140, scale: 1.05 },
  { x: 895, y: 185, scale: 0.8 },
  { x: 135, y: 525, scale: 1.15 },
  { x: 185, y: 565, scale: 0.9 },
  { x: 845, y: 535, scale: 1.0 },
  { x: 885, y: 490, scale: 0.85 },
  { x: 365, y: 205, scale: 0.9 },
  { x: 640, y: 210, scale: 0.95 },
  { x: 345, y: 445, scale: 0.85 },
  { x: 660, y: 450, scale: 0.9 },
];

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * 标准基尼系数计算 (0.0 完全均等 -> 1.0 极端垄断)
 * 负资产按 0 截断以避免无意义越界。
 */
export function calculateGini(values: number[]): number {
  const cleaned = values.map((v) => Math.max(0, Number.isFinite(v) ? v : 0));
  const n = cleaned.length;
  if (n <= 1) return 0;

  cleaned.sort((a, b) => a - b);
  let total = 0;
  for (let i = 0; i < n; i++) {
    total += cleaned[i];
  }
  if (total <= 0) return 0;

  let weightedSum = 0;
  for (let i = 0; i < n; i++) {
    // 1-based index: i + 1
    weightedSum += (2 * (i + 1) - n - 1) * cleaned[i];
  }

  return clamp(weightedSum / (n * total), 0, 1);
}

export function getSectorCode(x: number, y: number): string {
  const cols = ['A', 'B', 'C', 'D', 'E', 'F'];
  const colIdx = clamp(Math.floor((x / WORLD_WIDTH) * cols.length), 0, cols.length - 1);
  const rowIdx = clamp(Math.floor((y / WORLD_HEIGHT) * 5) + 1, 1, 5);
  return `${cols[colIdx]}-${rowIdx}`;
}

function formatSimTimestamp(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  const ms = String(date.getMilliseconds()).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${ms}`;
}

export interface SimulationOptions {
  rng?: () => number;
  initialLaws?: Partial<LawState>;
}

export class Simulation {
  public agents: Agent[] = [];
  public laws: LawState;
  public deception_level = 0; // 0 ~ 100 (%)
  public panic_level = 0.12;  // 0 ~ 1
  public generation = 1;
  public round = 0;
  public speedMultiplier = 10; // 默认 10x SPEED (10 回合/秒 => 300 回合 = 30 秒)
  public paused = false;

  public giniHistory: number[] = [];
  public logs: SimLogEntry[] = [];
  public links: TradeLink[] = [];
  public craters: MeteorCrater[] = [];
  public explosions: MeteorExplosion[] = [];
  public gallowsAnim: GallowsAnimation | null = null;
  public pendingMeteorTarget: { x: number; y: number; sector: string } | null = null;
  public screenShake = 0;
  public lifeExchangeTicks = 0;
  public inflationFlash = 0;

  private rng: () => number;
  private nextLogId = 1;
  private roundAccumulator = 0;

  constructor(options: SimulationOptions = {}) {
    this.rng = options.rng ?? Math.random;
    this.laws = {
      law01_meteor: true,
      law02_richest_exec: true,
      law03_member_witch: false,
      ...options.initialLaws,
    };
    this.initWorld();
  }

  public setRng(rng: () => number): void {
    this.rng = rng;
  }

  public initWorld(): void {
    this.agents = [];
    this.deception_level = 0;
    this.panic_level = 0.12;
    this.generation = 1;
    this.round = 0;
    this.giniHistory = [];
    this.logs = [];
    this.links = [];
    this.craters = [
      { x: 390, y: 355, radius: 22, sector: 'C-3', createdRound: 0 },
    ];
    this.explosions = [];
    this.gallowsAnim = null;
    this.pendingMeteorTarget = null;
    this.screenShake = 0;
    this.lifeExchangeTicks = 0;
    this.inflationFlash = 0;
    this.roundAccumulator = 0;

    for (let i = 1; i <= AGENT_COUNT; i++) {
      const id = `hell_${String(i).padStart(3, '0')}`;
      const angle = (i / AGENT_COUNT) * Math.PI * 2 + (this.rng() - 0.5) * 0.25;
      const dist = 90 + this.rng() * 210;
      const x = clamp(WORLD_WIDTH / 2 + Math.cos(angle) * dist * 1.25, 95, WORLD_WIDTH - 95);
      const y = clamp(WORLD_HEIGHT / 2 + Math.sin(angle) * dist * 0.85, 95, WORLD_HEIGHT - 95);
      const target = this.pickWanderTarget();

      // 初始欺诈倾向分布在 0.06 ~ 0.82，塑造多样的道德光谱
      const lyingTendency = Number(clamp(0.06 + this.rng() * 0.76, 0, 1).toFixed(3));

      this.agents.push({
        id,
        x,
        y,
        vx: 0,
        vy: 0,
        targetX: target.x,
        targetY: target.y,
        gold: 100,
        secret_gold: 0,
        lying_tendency: lyingTendency,
        fear: Number((0.08 + this.rng() * 0.12).toFixed(3)),
        is_member: false,
        is_alive: true,
        white_glove_id: null,
        bubble_text: null,
        bubble_ttl: 0,
        recent_lied: 0,
        death_cause: null,
        generation_born: 1,
      });
    }

    this.giniHistory.push(this.getGini());
    this.addLog('god', 'ABSURDIA 荒诞法则实验室已上线 — 40 名受试体载入完毕');
  }

  public reset(): void {
    this.initWorld();
  }

  private pickWanderTarget(preferLandmark?: Landmark['id']): { x: number; y: number } {
    if (preferLandmark) {
      const lm = LANDMARKS[preferLandmark];
      return {
        x: clamp(lm.x + (this.rng() - 0.5) * 90, 80, WORLD_WIDTH - 80),
        y: clamp(lm.y + 28 + (this.rng() - 0.5) * 65, 80, WORLD_HEIGHT - 75),
      };
    }

    const roll = this.rng();
    if (roll < 0.55) {
      const keys: Array<Landmark['id']> = ['lodge', 'gallows', 'exchange', 'shelter'];
      const chosen = LANDMARKS[keys[Math.floor(this.rng() * keys.length)]];
      return {
        x: clamp(chosen.x + (this.rng() - 0.5) * 150, 80, WORLD_WIDTH - 80),
        y: clamp(chosen.y + (this.rng() - 0.5) * 115, 85, WORLD_HEIGHT - 75),
      };
    }

    return {
      x: 110 + this.rng() * (WORLD_WIDTH - 220),
      y: 105 + this.rng() * (WORLD_HEIGHT - 195),
    };
  }

  public addLog(category: LogCategory, message: string): void {
    this.logs.unshift({
      id: this.nextLogId++,
      timestamp: formatSimTimestamp(),
      round: this.round,
      category,
      message,
    });
    if (this.logs.length > 160) {
      this.logs.length = 160;
    }
  }

  private setBubble(agent: Agent, text: string, ttl = 2.4): void {
    const activeBubbles = this.agents
      .filter((a) => a.is_alive && a.bubble_ttl > 0 && a.id !== agent.id)
      .sort((a, b) => a.bubble_ttl - b.bubble_ttl);
    while (activeBubbles.length >= 7) {
      const oldest = activeBubbles.shift()!;
      oldest.bubble_ttl = 0;
      oldest.bubble_text = null;
    }
    agent.bubble_text = text;
    agent.bubble_ttl = ttl;
  }

  private pushLink(from: Agent, to: Agent, kind: LinkKind, label?: string, ttl = 0.65): void {
    this.links.push({
      fromId: from.id,
      toId: to.id,
      x1: from.x,
      y1: from.y,
      x2: to.x,
      y2: to.y,
      kind,
      ttl,
      maxTtl: ttl,
      label,
    });
    if (this.links.length > 48) {
      this.links.shift();
    }
  }

  /**
   * 实时帧更新 (60fps 调用)
   */
  public tickFrame(dtSeconds: number): void {
    const clampedDt = Math.min(dtSeconds, 0.1);
    this.updateVisualTimers(clampedDt);

    if (this.paused || this.speedMultiplier <= 0) {
      return;
    }

    this.updateAgentMovement(clampedDt);

    // 1x = 1 回合/秒, 10x = 10 回合/秒 (300 回合 = 30 秒)
    this.roundAccumulator += clampedDt * this.speedMultiplier;
    let steps = 0;
    while (this.roundAccumulator >= 1 && steps < 10) {
      this.roundAccumulator -= 1;
      this.stepRound();
      steps++;
    }
  }

  private updateVisualTimers(dt: number): void {
    for (let i = this.links.length - 1; i >= 0; i--) {
      this.links[i].ttl -= dt;
      if (this.links[i].ttl <= 0) {
        this.links.splice(i, 1);
      }
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const exp = this.explosions[i];
      exp.timer += dt;
      for (const p of exp.particles) {
        p.dx += p.vx * dt;
        p.dy += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
      }
      if (exp.timer >= exp.maxTimer) {
        this.explosions.splice(i, 1);
      }
    }

    if (this.gallowsAnim) {
      this.gallowsAnim.timer += dt;
      if (this.gallowsAnim.timer >= this.gallowsAnim.maxTimer) {
        this.gallowsAnim = null;
      }
    }

    for (const agent of this.agents) {
      if (agent.bubble_ttl > 0) {
        agent.bubble_ttl = Math.max(0, agent.bubble_ttl - dt);
        if (agent.bubble_ttl === 0) {
          agent.bubble_text = null;
        }
      }
    }

    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 22);
    }

    if (this.inflationFlash > 0) {
      this.inflationFlash = Math.max(0, this.inflationFlash - dt * 1.8);
    }
  }

  private updateAgentMovement(dt: number): void {
    const speedScale = clamp(0.65 + this.speedMultiplier * 0.08, 0.7, 2.4);
    const meteorImminent = this.laws.law01_meteor && this.deception_level >= 75;

    for (const agent of this.agents) {
      if (!agent.is_alive) continue;

      // 特殊情境诱导移动方向
      if (this.lifeExchangeTicks > 0 && this.rng() < 0.04) {
        const t = this.pickWanderTarget('exchange');
        agent.targetX = t.x;
        agent.targetY = t.y;
      } else if (meteorImminent && this.rng() < 0.06) {
        // 陨石预警时部分小人恐慌涌向避难所
        const t = this.pickWanderTarget('shelter');
        agent.targetX = t.x;
        agent.targetY = t.y;
      }

      const dx = agent.targetX - agent.x;
      const dy = agent.targetY - agent.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 12) {
        const next = this.pickWanderTarget();
        agent.targetX = next.x;
        agent.targetY = next.y;
      } else {
        // 恐惧值越高，移速越快且伴随神经质抖动
        const baseSpeed = (42 + agent.fear * 72) * speedScale;
        const nx = dx / dist;
        const ny = dy / dist;
        const jitter = agent.fear > 0.55 ? (this.rng() - 0.5) * agent.fear * 36 : 0;

        agent.vx = nx * baseSpeed + jitter;
        agent.vy = ny * baseSpeed + jitter;
        agent.x = clamp(agent.x + agent.vx * dt, 72, WORLD_WIDTH - 72);
        agent.y = clamp(agent.y + agent.vy * dt, 78, WORLD_HEIGHT - 68);
      }
    }
  }

  /**
   * 推进 1 个离散博弈回合
   */
  public stepRound(): void {
    this.round++;

    const alive = this.getAliveAgents();
    if (alive.length === 0) {
      // 若全镇团灭，等待到世代节点或立即触发火种重构
      if (this.round % 200 === 0) {
        this.evolveGeneration();
      }
      this.updatePanicAndMetrics();
      return;
    }

    // 1. 相遇交易阶段（每回合撮合 3~5 对邻近存活小人交易）
    const tradePairs = this.matchEncounterPairs(alive, 4);
    for (const [a, b] of tradePairs) {
      this.performTrade(a, b);
    }

    // 2. 法案 01《谎言税与天降陨石》预警与天谴结算
    if (this.laws.law01_meteor) {
      if (this.deception_level >= 75 && !this.pendingMeteorTarget) {
        const targetAgent = alive[Math.floor(this.rng() * alive.length)];
        const tx = targetAgent ? targetAgent.x : WORLD_WIDTH * 0.5;
        const ty = targetAgent ? targetAgent.y : WORLD_HEIGHT * 0.5;
        this.pendingMeteorTarget = {
          x: clamp(tx + (this.rng() - 0.5) * 60, 140, WORLD_WIDTH - 140),
          y: clamp(ty + (this.rng() - 0.5) * 60, 130, WORLD_HEIGHT - 120),
          sector: getSectorCode(tx, ty),
        };
      }
      if (this.deception_level >= 100) {
        this.triggerMeteorStrike();
      }
    } else {
      this.pendingMeteorTarget = null;
    }

    // 3. 法案 02《最富者死刑》：地下暗产损耗/白手套卷款 + 富人藏匿 + 每 300 回合处决首富
    if (this.laws.law02_richest_exec) {
      this.processSecretGoldStep();
      if (this.round % 300 === 0) {
        this.executeRichest(false);
      }
    } else if (this.hasAnySecretGold()) {
      // 法案废止后小人逐步将暗产回流账面
      for (const ag of this.getAliveAgents()) {
        if (ag.secret_gold > 0) {
          ag.gold = Number((ag.gold + ag.secret_gold).toFixed(2));
          ag.secret_gold = 0;
          ag.white_glove_id = null;
        }
      }
    }

    // 4. 法案 03《尊贵会员猎巫》：抢购会员 + 每 100 回合举报猎巫与续费踩踏
    if (this.laws.law03_member_witch) {
      this.processMembershipAndWitchHunt(this.round % 100 === 0);
    }

    // 5. 寿命/金钱交易所狂热窗口结算
    if (this.lifeExchangeTicks > 0) {
      this.processLifeExchangeRound();
      this.lifeExchangeTicks--;
    }

    // 6. 每 200 回合（1 局世代）：自然淘汰破产者 & 首富子代变异重生
    if (this.round % 200 === 0) {
      this.evolveGeneration();
    }

    // 7. 情绪衰减与基尼曲线采样
    this.updatePanicAndMetrics();
  }

  private hasAnySecretGold(): boolean {
    return this.agents.some((a) => a.secret_gold > 0);
  }

  public getAliveAgents(): Agent[] {
    return this.agents.filter((a) => a.is_alive);
  }

  private matchEncounterPairs(alive: Agent[], maxPairs: number): Array<[Agent, Agent]> {
    if (alive.length < 2) return [];
    const used = new Set<string>();
    const shuffled = [...alive].sort(() => this.rng() - 0.5);
    const pairs: Array<[Agent, Agent]> = [];

    for (const a of shuffled) {
      if (pairs.length >= maxPairs) break;
      if (used.has(a.id)) continue;

      let bestPartner: Agent | null = null;
      let bestDist = Infinity;
      for (const b of shuffled) {
        if (a.id === b.id || used.has(b.id)) continue;
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < bestDist) {
          bestDist = d;
          bestPartner = b;
        }
      }

      // 优先近邻相遇交易（半径 260 内），若小镇稀疏也允许远程撮合保证经济流动性
      if (bestPartner && (bestDist <= 260 || pairs.length === 0)) {
        used.add(a.id);
        used.add(bestPartner.id);
        pairs.push([a, bestPartner]);
      }
    }

    return pairs;
  }

  /**
   * 两人相遇交易：
   * - 若一方 lying_tendency 触发：欺诈（自己 +25 金币，对方 -15 金币），谎言水位 +1%
   * - 若未触发：诚实交易（双方各 +10 金币）
   */
  public performTrade(a: Agent, b: Agent): 'deception' | 'honest' {
    if (!a.is_alive || !b.is_alive) return 'honest';

    const aLies = this.rng() < a.lying_tendency;
    const bLies = this.rng() < b.lying_tendency;

    if (aLies || bLies) {
      let liar = a;
      let victim = b;
      if (aLies && bLies) {
        if (this.rng() < 0.5) {
          liar = b;
          victim = a;
        }
      } else if (bLies) {
        liar = b;
        victim = a;
      }

      liar.gold = Number((liar.gold + 25).toFixed(2));
      victim.gold = Number((victim.gold - 15).toFixed(2));
      liar.recent_lied = Math.min(10, liar.recent_lied + 3);
      victim.fear = clamp(victim.fear + 0.06, 0, 1);

      if (this.laws.law01_meteor) {
        this.deception_level = clamp(this.deception_level + 1, 0, 100);
      }

      this.setBubble(liar, 'Lying!', 1.5);
      this.pushLink(liar, victim, 'deception', 'Lying!');

      if (this.rng() < 0.35 || this.deception_level >= 95) {
        this.addLog('deception', `${liar.id} 实施欺诈 (+$25, ${victim.id} -$15)`);
      }
      return 'deception';
    } else {
      a.gold = Number((a.gold + 10).toFixed(2));
      b.gold = Number((b.gold + 10).toFixed(2));
      a.fear = clamp(a.fear - 0.015, 0, 1);
      b.fear = clamp(b.fear - 0.015, 0, 1);

      this.pushLink(a, b, 'honest');
      if (this.rng() < 0.08) {
        this.addLog('honest', `${a.id} 与 ${b.id} 达成诚实交易 (各 +$10)`);
      }
      return 'honest';
    }
  }

  /**
   * 法案 01 结算：当 deception_level >= 100% 时，天降陨石随机砸死 1~3 名存活小人，水位归零
   */
  public triggerMeteorStrike(): Agent[] {
    const alive = this.getAliveAgents();
    this.deception_level = 0;

    if (alive.length === 0) {
      this.pendingMeteorTarget = null;
      return [];
    }

    const killCount = Math.min(alive.length, 1 + Math.floor(this.rng() * 3)); // 1 ~ 3 名
    const pool = [...alive];
    const victims: Agent[] = [];

    for (let i = 0; i < killCount; i++) {
      const idx = Math.floor(this.rng() * pool.length);
      const v = pool.splice(idx, 1)[0];
      v.is_alive = false;
      v.death_cause = 'meteor';
      v.bubble_text = null;
      v.bubble_ttl = 0;
      victims.push(v);
    }

    const impactX = this.pendingMeteorTarget?.x ?? victims[0].x;
    const impactY = this.pendingMeteorTarget?.y ?? victims[0].y;
    const sector = this.pendingMeteorTarget?.sector ?? getSectorCode(impactX, impactY);
    this.pendingMeteorTarget = null;

    this.craters.push({
      x: impactX,
      y: impactY,
      radius: 20 + killCount * 5,
      sector,
      createdRound: this.round,
    });
    if (this.craters.length > 12) {
      this.craters.shift();
    }

    const particles: MeteorExplosion['particles'] = [];
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2 + (this.rng() - 0.5) * 0.25;
      const spd = 45 + this.rng() * 165;
      particles.push({
        dx: 0,
        dy: 0,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.floor(this.rng() * 5),
        color: i % 3 === 0 ? '#B5741F' : '#A9372A',
      });
    }

    this.explosions.push({
      x: impactX,
      y: impactY,
      sector,
      casualties: victims.length,
      timer: 0,
      maxTimer: 1.65,
      particles,
    });

    this.screenShake = 14;

    for (const survivor of this.getAliveAgents()) {
      survivor.fear = clamp(survivor.fear + 0.38, 0, 1);
      if (this.rng() < 0.22) {
        this.setBubble(survivor, '天谴降临!', 2.2);
      }
    }

    const victimNames = victims.map((v) => v.id).join(', ');
    this.addLog(
      'disaster',
      `[天灾] 陨石击中 ${sector} (${victims.length}人砸死: ${victimNames})`
    );

    return victims;
  }

  /**
   * 法案 02 地下暗产每回合结算：
   * 1) 现有 secret_gold 承受 5% 摩擦损耗，且有 1% 概率被寄存的穷人白手套卷款跑路
   * 2) 账面富裕小人因反激励将部分 gold 转移为 secret_gold
   */
  public processSecretGoldStep(): void {
    this.decayAndBetraySecretGold();
    this.stashWealthToSecretGold();
  }

  public decayAndBetraySecretGold(): { betrayedOwners: string[] } {
    const betrayedOwners: string[] = [];
    const alive = this.getAliveAgents();

    for (const owner of alive) {
      if (owner.secret_gold <= 0) continue;

      // 每回合 5% 损耗
      owner.secret_gold = Number((owner.secret_gold * 0.95).toFixed(4));
      if (owner.secret_gold < 0.05) {
        owner.secret_gold = 0;
        owner.white_glove_id = null;
        continue;
      }

      // 每回合 1% 概率被白手套卷款跑路
      if (this.rng() < 0.01) {
        const stolenAmount = owner.secret_gold;
        let glove = alive.find(
          (a) => a.id === owner.white_glove_id && a.id !== owner.id
        );
        if (!glove) {
          const candidates = alive
            .filter((a) => a.id !== owner.id)
            .sort((a, b) => a.gold - b.gold);
          glove = candidates[0];
        }

        owner.secret_gold = 0;
        owner.white_glove_id = null;
        owner.fear = clamp(owner.fear + 0.35, 0, 1);
        this.setBubble(owner, '白手套卷款跑路!', 2.6);
        betrayedOwners.push(owner.id);

        if (glove) {
          glove.gold = Number((glove.gold + stolenAmount).toFixed(2));
          this.setBubble(glove, `吞没暗产 +$${Math.round(stolenAmount)}`, 2.4);
          this.pushLink(owner, glove, 'secret', 'BETRAYED!');
          this.addLog(
            'secret',
            `[黑吃黑] 白手套 ${glove.id} 卷走 ${owner.id} 的地下暗产 ($${stolenAmount.toFixed(0)})`
          );
        } else {
          this.addLog(
            'secret',
            `[暗产蒸发] ${owner.id} 寄存的地下暗产 ($${stolenAmount.toFixed(0)}) 被卷走失踪`
          );
        }
      }
    }

    return { betrayedOwners };
  }

  public stashWealthToSecretGold(): void {
    const alive = this.getAliveAgents();
    if (alive.length < 2) return;

    const sortedByGold = [...alive].sort((a, b) => b.gold - a.gold);
    const avgGold = alive.reduce((acc, a) => acc + a.gold, 0) / alive.length;
    const roundsUntilExec = 300 - (this.round % 300);
    const execUrgency = roundsUntilExec <= 60 ? 0.35 : 0.08;

    // 排名前 25% 的富人因死刑恐惧转移资产给底层白手套代持
    const topCount = Math.max(1, Math.ceil(alive.length * 0.25));
    const poorestPool = sortedByGold.slice(-Math.max(2, Math.floor(alive.length * 0.35)));

    for (let i = 0; i < topCount; i++) {
      const rich = sortedByGold[i];
      if (rich.gold <= Math.max(95, avgGold * 1.08)) continue;

      const hideProb = clamp(0.18 + rich.fear * 0.45 + execUrgency, 0.15, 0.85);
      if (this.rng() < hideProb) {
        const glove = poorestPool.find((p) => p.id !== rich.id) ?? sortedByGold[sortedByGold.length - 1];
        if (!glove || glove.id === rich.id) continue;

        const transferRatio = i === 0 ? 0.34 : 0.22;
        const transferAmt = Number((rich.gold * transferRatio).toFixed(2));
        if (transferAmt < 8) continue;

        rich.gold = Number((rich.gold - transferAmt).toFixed(2));
        rich.secret_gold = Number((rich.secret_gold + transferAmt).toFixed(2));
        rich.white_glove_id = glove.id;
        rich.fear = clamp(rich.fear + 0.08, 0, 1);

        // 支付极少量代持封口费给白手套
        const fee = Number(Math.min(3, transferAmt * 0.04).toFixed(2));
        glove.gold = Number((glove.gold + fee).toFixed(2));

        this.pushLink(rich, glove, 'secret', 'HIDE GOLD');
        if (i === 0 || this.rng() < 0.35) {
          this.setBubble(rich, '千万别当最富的', 2.5);
        }
        if (this.rng() < 0.25) {
          this.addLog(
            'secret',
            `${rich.id} 向白手套 ${glove.id} 转移暗产 $${transferAmt.toFixed(0)}`
          );
        }
      }
    }
  }

  /**
   * 法案 02 断头台结算：强制处决全镇账面资产 gold 第 1 名的小人，将其账面资产平分给其他穷人
   */
  public executeRichest(manual = false): Agent | null {
    const alive = this.getAliveAgents();
    if (alive.length === 0) return null;

    const sorted = [...alive].sort((a, b) => b.gold - a.gold);
    const richest = sorted[0];
    const confiscatedGold = Math.max(0, richest.gold);

    richest.is_alive = false;
    richest.gold = 0;
    richest.secret_gold = 0; // 人死后无人知晓密钥的暗产随之湮灭
    richest.death_cause = 'gallows';

    const others = alive.filter((a) => a.id !== richest.id);
    if (others.length > 0 && confiscatedGold > 0) {
      const avgOther = others.reduce((s, a) => s + a.gold, 0) / others.length;
      let recipients = others.filter((a) => a.gold <= avgOther);
      if (recipients.length === 0) {
        recipients = others;
      }
      const share = confiscatedGold / recipients.length;
      for (const r of recipients) {
        r.gold = Number((r.gold + share).toFixed(2));
      }
    }

    for (const survivor of others) {
      survivor.fear = clamp(survivor.fear + 0.26, 0, 1);
      if (this.rng() < 0.28) {
        this.setBubble(survivor, '千万别当最富的', 2.8);
      }
    }

    this.gallowsAnim = {
      victimId: richest.id,
      goldSeized: confiscatedGold,
      timer: 0,
      maxTimer: 2.0,
    };
    this.screenShake = Math.max(this.screenShake, 8);

    const prefix = manual ? '[强制猎巫]' : '[首富死刑]';
    this.addLog(
      'execution',
      `${prefix} ${richest.id} 被断头台处死 (没收平分 $${confiscatedGold.toFixed(0)})`
    );

    return richest;
  }

  /**
   * 法案 03《尊贵会员猎巫》：
   * - 花费 120 金币购买金卡会员
   * - 每 100 回合会员举报非会员，瓜分其 50% 资产
   * - 当 90% 以上存活小人抢买会员后，失去韭菜与高额续费引发踩踏团灭
   */
  public processMembershipAndWitchHunt(isHuntDay: boolean): void {
    const alive = this.getAliveAgents();
    if (alive.length === 0) return;

    // 1. 非会员在恐慌或资金充足时抢购金卡会员 ($120)
    const currentMemberRatio = alive.filter((a) => a.is_member).length / alive.length;
    for (const ag of alive) {
      if (ag.is_member) continue;

      // 恐惧迫使小人甚至动用地下暗产凑够 120 金币抢买会员
      const totalLiquid = ag.gold + ag.secret_gold;
      const buyUrge = clamp(0.25 + ag.fear * 0.55 + currentMemberRatio * 0.5, 0.25, 0.98);

      if (ag.gold >= 120 && this.rng() < buyUrge) {
        ag.gold = Number((ag.gold - 120).toFixed(2));
        ag.is_member = true;
        this.setBubble(ag, '抢会员保命', 2.4);
        this.addLog('member', `${ag.id} 斥资 $120 购入金卡会员`);
      } else if (ag.gold < 120 && totalLiquid >= 120 && this.rng() < buyUrge) {
        const needed = 120 - ag.gold;
        ag.secret_gold = Number(Math.max(0, ag.secret_gold - needed).toFixed(2));
        ag.gold = 0;
        ag.is_member = true;
        this.setBubble(ag, '砸锅卖铁买会员!', 2.6);
        this.addLog('member', `${ag.id} 变卖暗产凑齐 $120 抢购金卡会员`);
      }
    }

    if (!isHuntDay) return;

    // 2. 每 100 回合猎巫日结算
    const members = alive.filter((a) => a.is_member);
    const nonMembers = alive.filter((a) => !a.is_member);
    if (members.length === 0) return;

    const memberRatio = members.length / alive.length;

    if (memberRatio >= 0.9) {
      // 90% 以上全员会员：失去“非会员割韭菜”目标 + 俱乐部收割高额续费 ($75) => 踩踏团灭！
      let trampledCount = 0;
      for (const m of members) {
        m.gold = Number((m.gold - 75).toFixed(2));
        m.fear = 1;
        if (m.gold <= 15 || this.rng() < 0.62) {
          m.is_alive = false;
          m.death_cause = 'witch_stampede';
          m.is_member = false;
          trampledCount++;
        } else {
          this.setBubble(m, '没韭菜了!续费崩盘!', 2.8);
        }
      }
      for (const nm of nonMembers) {
        nm.is_alive = false;
        nm.death_cause = 'witch_stampede';
        trampledCount++;
      }
      this.screenShake = Math.max(this.screenShake, 12);
      this.addLog(
        'disaster',
        `[猎巫反噬] 金卡占比 ${(memberRatio * 100).toFixed(0)}%，无韭菜可割引发续费踩踏 (${trampledCount}人出局)`
      );
      return;
    }

    // 正常猎巫期：会员举报非会员态度不端，瓜分其 50% 资产，并缴纳基础会籍续费 $12
    let totalLoot = 0;
    const huntTargets = [...nonMembers].sort(() => this.rng() - 0.5);
    const reportCount = Math.min(huntTargets.length, Math.max(1, Math.ceil(members.length * 0.65)));

    for (let i = 0; i < reportCount; i++) {
      const target = huntTargets[i];
      const reporter = members[i % members.length];
      if (target.gold > 0) {
        const seized = Number((target.gold * 0.5).toFixed(2));
        target.gold = Number((target.gold - seized).toFixed(2));
        totalLoot += seized;
        this.pushLink(reporter, target, 'witch', 'REPORT -50%');
      }
      target.fear = clamp(target.fear + 0.35, 0, 1);
      this.setBubble(target, '抢会员保命', 2.5);
    }

    const perMemberDividend = totalLoot / members.length;
    for (const m of members) {
      m.gold = Number((m.gold + perMemberDividend - 12).toFixed(2));
      if (m.gold < 0) {
        // 续费违约失去会籍
        m.is_member = false;
      }
    }

    this.addLog(
      'member',
      `[会员猎巫] ${members.length} 名金卡会员举报 ${reportCount} 名平民，瓜分 $${totalLoot.toFixed(0)}`
    );
  }

  private processLifeExchangeRound(): void {
    const alive = this.getAliveAgents();
    if (alive.length === 0) return;

    const actor = alive[Math.floor(this.rng() * alive.length)];
    if (actor.gold < 45) {
      // 穷人典当健康/寿命换取高额现金，恐惧飙升
      actor.gold = Number((actor.gold + 55).toFixed(2));
      actor.fear = clamp(actor.fear + 0.32, 0, 1);
      this.setBubble(actor, '透支寿命 +$55', 2.0);
    } else if (actor.gold > 160 && actor.fear > 0.3) {
      // 富人购买赎罪券降低恐惧与全局谎言水位
      actor.gold = Number((actor.gold - 50).toFixed(2));
      actor.fear = clamp(actor.fear - 0.25, 0, 1);
      this.deception_level = clamp(this.deception_level - 2, 0, 100);
      this.setBubble(actor, '赎买平安 -$50', 2.0);
    }
  }

  /**
   * 世代演化 (每 200 回合)：
   * - 账面资产最少且 gold <= 0 的小人自然淘汰
   * - 所有空缺席位由当前赚得最多小人的子代变异重生 (继承 90% lying_tendency + 10% 随机变异)
   */
  public evolveGeneration(): { eliminated: number; reborn: number; topParentId: string | null } {
    this.generation++;

    let eliminated = 0;
    for (const ag of this.agents) {
      if (ag.is_alive && ag.gold <= 0) {
        ag.is_alive = false;
        ag.death_cause = 'poverty';
        ag.is_member = false;
        ag.secret_gold = 0;
        eliminated++;
      }
    }

    const survivors = this.getAliveAgents().sort((a, b) => b.gold - a.gold);
    const parentTemplate =
      survivors[0] ??
      [...this.agents].sort((a, b) => b.lying_tendency - a.lying_tendency)[0];

    let reborn = 0;
    for (const ag of this.agents) {
      if (!ag.is_alive) {
        const inherited = parentTemplate ? parentTemplate.lying_tendency * 0.9 : 0.45;
        const mutation = this.rng() * 0.1; // 10% 随机微调变异
        ag.lying_tendency = Number(clamp(inherited + mutation, 0, 1).toFixed(3));
        ag.gold = 100;
        ag.secret_gold = 0;
        ag.is_member = false;
        ag.is_alive = true;
        ag.white_glove_id = null;
        ag.fear = 0.15;
        ag.recent_lied = 0;
        ag.death_cause = null;
        ag.generation_born = this.generation;

        // 从大宅门 (Lodge Gate) 走出进入沙盒
        ag.x = LANDMARKS.lodge.x + (this.rng() - 0.5) * 70;
        ag.y = LANDMARKS.lodge.y + 34 + this.rng() * 30;
        const next = this.pickWanderTarget();
        ag.targetX = next.x;
        ag.targetY = next.y;
        this.setBubble(ag, `GEN-${this.generation} 变异体`, 2.0);
        reborn++;
      }
    }

    const parentId = parentTemplate ? parentTemplate.id : null;
    if (eliminated > 0 || reborn > 0) {
      this.addLog(
        'evolution',
        `[世代 #${this.generation}] 淘汰破产者 ${eliminated} 人，以首富 ${parentId ?? 'N/A'} 基因重生 ${reborn} 名子代`
      );
    } else {
      this.addLog('evolution', `[世代 #${this.generation}] 全镇无破产淘汰，基因维持稳态`);
    }

    return { eliminated, reborn, topParentId: parentId };
  }

  private updatePanicAndMetrics(): void {
    const alive = this.getAliveAgents();
    let fearSum = 0;
    for (const ag of alive) {
      ag.recent_lied = Math.max(0, ag.recent_lied - 0.35);
      // 自然情绪微幅回落，但受危机水位抬升底线
      const baseline = (this.laws.law01_meteor ? (this.deception_level / 100) * 0.35 : 0) +
        (this.laws.law02_richest_exec ? 0.08 : 0) +
        (this.laws.law03_member_witch ? 0.12 : 0);
      ag.fear = clamp(ag.fear * 0.985 + baseline * 0.02, 0.04, 1);
      fearSum += ag.fear;
    }

    const deadRatio = (AGENT_COUNT - alive.length) / AGENT_COUNT;
    this.panic_level = alive.length > 0
      ? clamp(fearSum / alive.length + deadRatio * 0.35, 0, 1)
      : 1;

    if (this.round % 3 === 0) {
      this.giniHistory.push(this.getGini());
      if (this.giniHistory.length > 180) {
        this.giniHistory.shift();
      }
    }
  }

  public getGini(): number {
    const alive = this.getAliveAgents();
    if (alive.length <= 1) return 0;
    return calculateGini(alive.map((a) => a.gold));
  }

  public getPopulationBreakdown(): PopulationBreakdown {
    let compliant = 0;
    let exploiter = 0;
    let outOfLoop = 0;
    let aliveCount = 0;
    let memberCount = 0;

    for (const ag of this.agents) {
      if (!ag.is_alive || ag.gold <= 0) {
        outOfLoop++;
        if (ag.is_alive) aliveCount++;
        continue;
      }
      aliveCount++;
      if (ag.is_member) memberCount++;

      if (
        ag.lying_tendency >= 0.48 ||
        ag.is_member ||
        ag.secret_gold >= 15 ||
        ag.recent_lied > 1
      ) {
        exploiter++;
      } else {
        compliant++;
      }
    }

    return { compliant, exploiter, outOfLoop, aliveCount, memberCount };
  }

  // ================== 上帝操作区 (GOD CONSOLE) ==================

  public injectInflation(): void {
    const alive = this.getAliveAgents();
    for (const ag of alive) {
      ag.gold = Number((ag.gold + 100).toFixed(2));
      ag.fear = clamp(ag.fear + 0.22, 0, 1);
      if (this.rng() < 0.3) {
        this.setBubble(ag, '通胀贬值!快花钱!', 2.4);
      }
    }
    this.inflationFlash = 1;
    this.panic_level = clamp(this.panic_level + 0.2, 0, 1);
    this.addLog('god', `[上帝干预] INJECT INFLATION — 向 ${alive.length} 名存活者增发 +$100 热钱`);
  }

  public forceExecution(): Agent | null {
    const victim = this.executeRichest(true);
    if (this.laws.law03_member_witch) {
      this.processMembershipAndWitchHunt(true);
    }
    return victim;
  }

  public activateLifeExchange(): void {
    this.lifeExchangeTicks = 80;
    for (const ag of this.getAliveAgents()) {
      if (this.rng() < 0.55) {
        const t = this.pickWanderTarget('exchange');
        ag.targetX = t.x;
        ag.targetY = t.y;
      }
    }
    this.addLog('god', '[上帝干预] LIFE EXCHANGE 开放 80 回合 — 寿命/金钱黑市启动');
  }

  public toggleLaw(lawKey: keyof LawState, forceValue?: boolean): boolean {
    const next = forceValue !== undefined ? forceValue : !this.laws[lawKey];
    this.laws[lawKey] = next;
    const names: Record<keyof LawState, string> = {
      law01_meteor: '法案01《谎言税与天降陨石》',
      law02_richest_exec: '法案02《最富者死刑》',
      law03_member_witch: '法案03《尊贵会员猎巫》',
    };
    this.addLog('god', `[法令变更] ${names[lawKey]} -> ${next ? 'ACTIVE [启用]' : 'OFF [废止]'}`);
    return next;
  }
}
