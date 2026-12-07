import {
  AGENT_COUNT,
  ANCIENT_TREES,
  Agent,
  LANDMARKS,
  Landmark,
  LawState,
  SCENARIO_PRESETS,
  ScenarioId,
  Simulation,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  clamp,
} from './simulation';

const PALETTE = {
  bg: '#101216',
  panel: '#14181e',
  gridMinor: '#161b22',
  gridMajor: '#1f2730',
  roadFill: '#181e26',
  roadEdge: '#27313d',
  oxideRed: '#A9372A',
  passGreen: '#2F6B4F',
  warnAmber: '#B5741F',
  coldCyan: '#3E5C5A',
  secretPurple: '#8A56AC',
  textMain: '#D5DCE3',
  textDim: '#788492',
};

interface ViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

export class SandboxView {
  private sim: Simulation;
  private sandboxCanvas: HTMLCanvasElement;
  private sandboxCtx: CanvasRenderingContext2D;
  private giniCanvas: HTMLCanvasElement;
  private giniCtx: CanvasRenderingContext2D;
  private structureCanvas: HTMLCanvasElement;
  private structureCtx: CanvasRenderingContext2D;

  private transform: ViewportTransform = {
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    width: 800,
    height: 600,
  };

  private giniCssW = 300;
  private giniCssH = 80;
  private hoveredAgentId: string | null = null;
  private trackedAgentId: string | null = null;
  private activeTab: 'events' | 'charts' = 'events';
  private lastRenderedLogId = 0;
  private totalMajorEvents = 0;
  private isLogHovered = false;
  private frameCounter = 0;
  private fpsTimer = 0;
  private currentFps = 60;
  private animClock = 0;

  private dom: {
    sysDot: HTMLElement;
    hudAlive: HTMLElement;
    hudVip: HTMLElement;
    hudExecCd: HTMLElement;
    hudFps: HTMLElement;
    obsBanner: HTMLElement;
    obsTag: HTMLElement;
    obsHint: HTMLElement;
    btnHeroStart: HTMLButtonElement;
    trackerEmpty: HTMLElement;
    dossierCard: HTMLElement;
    dosId: HTMLElement;
    dosStatus: HTMLElement;
    dosGold: HTMLElement;
    dosSecret: HTMLElement;
    dosGene: HTMLElement;
    dosFear: HTMLElement;
    dosAction: HTMLElement;
    simStatusText: HTMLElement;
    genCounter: HTMLElement;
    roundCounter: HTMLElement;
    wealthSummary: HTMLElement;
    giniValue: HTMLElement;
    giniMiniBadge: HTMLElement;
    eventCountBadge: HTMLElement;
    meteorWarnTag: HTMLElement;
    deceptionVal: HTMLElement;
    deceptionFill: HTMLElement;
    deceptionBar: HTMLElement;
    panicLabel: HTMLElement;
    panicVal: HTMLElement;
    panicFill: HTMLElement;
    cntCompliant: HTMLElement;
    cntExploiter: HTMLElement;
    cntOut: HTMLElement;
    barCompliant: HTMLElement;
    barExploiter: HTMLElement;
    barOut: HTMLElement;
    logViewport: HTMLElement;
    logScrollHint: HTMLElement;
    panelEvents: HTMLElement;
    panelCharts: HTMLElement;
    tabBtnEvents: HTMLButtonElement;
    tabBtnCharts: HTMLButtonElement;
    chkLaw01: HTMLInputElement;
    chkLaw02: HTMLInputElement;
    chkLaw03: HTMLInputElement;
    speedBtns: NodeListOf<HTMLButtonElement>;
    scenarioBtns: NodeListOf<HTMLButtonElement>;
  };

  constructor(sim: Simulation) {
    this.sim = sim;

    this.sandboxCanvas = document.getElementById('sandbox-canvas') as HTMLCanvasElement;
    this.giniCanvas = document.getElementById('gini-canvas') as HTMLCanvasElement;
    this.structureCanvas = document.getElementById('structure-canvas') as HTMLCanvasElement;

    const sCtx = this.sandboxCanvas.getContext('2d');
    const gCtx = this.giniCanvas.getContext('2d');
    const stCtx = this.structureCanvas.getContext('2d');
    if (!sCtx || !gCtx || !stCtx) {
      throw new Error('Failed to initialize 2D Canvas contexts.');
    }
    this.sandboxCtx = sCtx;
    this.giniCtx = gCtx;
    this.structureCtx = stCtx;

    this.dom = {
      sysDot: document.getElementById('sys-dot')!,
      hudAlive: document.getElementById('hud-alive')!,
      hudVip: document.getElementById('hud-vip')!,
      hudExecCd: document.getElementById('hud-exec-cd')!,
      hudFps: document.getElementById('hud-fps')!,
      obsBanner: document.getElementById('observation-banner')!,
      obsTag: document.getElementById('obs-tag')!,
      obsHint: document.getElementById('obs-hint')!,
      btnHeroStart: document.getElementById('btn-hero-start') as HTMLButtonElement,
      trackerEmpty: document.getElementById('tracker-empty')!,
      dossierCard: document.getElementById('dossier-card')!,
      dosId: document.getElementById('dos-id')!,
      dosStatus: document.getElementById('dos-status')!,
      dosGold: document.getElementById('dos-gold')!,
      dosSecret: document.getElementById('dos-secret')!,
      dosGene: document.getElementById('dos-gene')!,
      dosFear: document.getElementById('dos-fear')!,
      dosAction: document.getElementById('dos-action')!,
      simStatusText: document.getElementById('sim-status-text')!,
      genCounter: document.getElementById('gen-counter')!,
      roundCounter: document.getElementById('round-counter')!,
      wealthSummary: document.getElementById('wealth-summary')!,
      giniValue: document.getElementById('gini-value')!,
      giniMiniBadge: document.getElementById('gini-mini-badge')!,
      eventCountBadge: document.getElementById('event-count-badge')!,
      meteorWarnTag: document.getElementById('meteor-warn-tag')!,
      deceptionVal: document.getElementById('deception-val')!,
      deceptionFill: document.getElementById('deception-fill')!,
      deceptionBar: document.getElementById('deception-bar')!,
      panicLabel: document.getElementById('panic-label')!,
      panicVal: document.getElementById('panic-val')!,
      panicFill: document.getElementById('panic-fill')!,
      cntCompliant: document.getElementById('cnt-compliant')!,
      cntExploiter: document.getElementById('cnt-exploiter')!,
      cntOut: document.getElementById('cnt-out')!,
      barCompliant: document.getElementById('bar-compliant')!,
      barExploiter: document.getElementById('bar-exploiter')!,
      barOut: document.getElementById('bar-out')!,
      logViewport: document.getElementById('log-viewport')!,
      logScrollHint: document.getElementById('log-scroll-hint')!,
      panelEvents: document.getElementById('panel-events')!,
      panelCharts: document.getElementById('panel-charts')!,
      tabBtnEvents: document.getElementById('tab-btn-events') as HTMLButtonElement,
      tabBtnCharts: document.getElementById('tab-btn-charts') as HTMLButtonElement,
      chkLaw01: document.getElementById('chk-law01') as HTMLInputElement,
      chkLaw02: document.getElementById('chk-law02') as HTMLInputElement,
      chkLaw03: document.getElementById('chk-law03') as HTMLInputElement,
      speedBtns: document.querySelectorAll<HTMLButtonElement>('.ctrl-chip'),
      scenarioBtns: document.querySelectorAll<HTMLButtonElement>('.scenario-btn'),
    };

    this.syncControlsWithSim();
    this.bindEvents();
    this.handleResize();
    window.addEventListener('resize', () => this.handleResize());
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => this.handleResize());
      ro.observe(this.sandboxCanvas.parentElement!);
      ro.observe(this.giniCanvas.parentElement!);
    }
  }

  private syncControlsWithSim(): void {
    this.dom.chkLaw01.checked = this.sim.laws.law01_meteor;
    this.dom.chkLaw02.checked = this.sim.laws.law02_richest_exec;
    this.dom.chkLaw03.checked = this.sim.laws.law03_member_witch;

    const targetSpd = this.sim.paused ? 0 : this.sim.speedMultiplier;
    this.dom.speedBtns.forEach((btn) => {
      const s = Number(btn.dataset.speed ?? '5');
      btn.classList.toggle('active', s === targetSpd);
    });

    this.dom.scenarioBtns.forEach((btn) => {
      const sc = btn.dataset.scenario as ScenarioId;
      btn.classList.toggle('active', sc === this.sim.activeScenario);
    });
  }

  private clearLogDom(): void {
    this.dom.logViewport.innerHTML = '';
    this.lastRenderedLogId = 0;
    this.totalMajorEvents = 0;
  }

  private switchScenario(scenarioId: Exclude<ScenarioId, 'custom'>): void {
    this.clearLogDom();
    this.sim.applyScenario(scenarioId);
    this.syncControlsWithSim();
  }

  private switchTab(tab: 'events' | 'charts'): void {
    this.activeTab = tab;
    this.dom.tabBtnEvents.classList.toggle('active', tab === 'events');
    this.dom.tabBtnCharts.classList.toggle('active', tab === 'charts');
    this.dom.panelEvents.classList.toggle('hidden', tab !== 'events');
    this.dom.panelCharts.classList.toggle('hidden', tab !== 'charts');
    if (tab === 'charts') {
      requestAnimationFrame(() => this.handleResize());
    }
  }

  private pickRandomAgentToTrack(): void {
    const alive = this.sim.getAliveAgents().filter((a) => a.id !== this.trackedAgentId);
    const pool = alive.length > 0 ? alive : this.sim.agents;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    if (picked) {
      this.trackedAgentId = picked.id;
    }
  }

  private pickRichestAgentToTrack(): void {
    const alive = [...this.sim.getAliveAgents()].sort((a, b) => b.gold - a.gold);
    if (alive[0]) {
      this.trackedAgentId = alive[0].id;
    }
  }

  private bindEvents(): void {
    // 顶部基线破冰按钮：如果当前在基线，一键开启 LAW-01；如果已在实验，一键退回基线对照
    this.dom.btnHeroStart.addEventListener('click', () => {
      if (this.sim.isBaselinePeace()) {
        this.sim.toggleLaw('law01_meteor', true);
        this.syncControlsWithSim();
      } else {
        this.switchScenario('baseline');
      }
    });

    document.getElementById('btn-preset-baseline')?.addEventListener('click', () => {
      this.switchScenario('baseline');
    });

    // 3 张一键实验剧本卡片
    this.dom.scenarioBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const sc = btn.dataset.scenario as Exclude<ScenarioId, 'custom'>;
        this.switchScenario(sc);
      });
    });

    // 速度切换按钮
    this.dom.speedBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const spd = Number(btn.dataset.speed ?? '5');
        if (spd === 0) {
          this.sim.paused = true;
        } else {
          this.sim.paused = false;
          this.sim.speedMultiplier = spd;
        }
        this.syncControlsWithSim();
      });
    });

    // 三套畸形法令勾选框
    const bindLawToggle = (el: HTMLInputElement, key: keyof LawState) => {
      el.addEventListener('change', () => {
        this.sim.toggleLaw(key, el.checked);
        this.syncControlsWithSim();
      });
    };
    bindLawToggle(this.dom.chkLaw01, 'law01_meteor');
    bindLawToggle(this.dom.chkLaw02, 'law02_richest_exec');
    bindLawToggle(this.dom.chkLaw03, 'law03_member_witch');

    // 上帝操作按钮
    document.getElementById('btn-inflation')?.addEventListener('click', () => {
      this.sim.injectInflation();
    });
    document.getElementById('btn-execution')?.addEventListener('click', () => {
      this.sim.forceExecution();
    });
    document.getElementById('btn-exchange')?.addEventListener('click', () => {
      this.sim.activateLifeExchange();
    });
    document.getElementById('btn-reset')?.addEventListener('click', () => {
      this.clearLogDom();
      this.sim.reset();
      this.syncControlsWithSim();
    });

    // Tab 切换
    this.dom.tabBtnEvents.addEventListener('click', () => this.switchTab('events'));
    this.dom.tabBtnCharts.addEventListener('click', () => this.switchTab('charts'));

    // 个体盯梢快捷抓手
    document.getElementById('btn-track-random')?.addEventListener('click', () => {
      this.pickRandomAgentToTrack();
    });
    document.getElementById('btn-track-richest')?.addEventListener('click', () => {
      this.pickRichestAgentToTrack();
    });
    document.getElementById('btn-dos-next')?.addEventListener('click', () => {
      this.pickRandomAgentToTrack();
    });
    document.getElementById('btn-dos-close')?.addEventListener('click', () => {
      this.trackedAgentId = null;
    });

    // 日志悬停暂停自动滚屏
    this.dom.logViewport.addEventListener('mouseenter', () => {
      this.isLogHovered = true;
      this.dom.logScrollHint.textContent = 'HOLD';
    });
    this.dom.logViewport.addEventListener('mouseleave', () => {
      this.isLogHovered = false;
      this.dom.logScrollHint.textContent = 'AUTO';
      this.dom.logViewport.scrollTop = this.dom.logViewport.scrollHeight;
    });

    // 画布悬停与点击锁定盯梢受试体（放大高速移动下的点击判定半径，命中中心对准像素小人躯干）
    const findAgentNearPointer = (ev: MouseEvent, maxWorldDist: number): Agent | null => {
      const rect = this.sandboxCanvas.getBoundingClientRect();
      const sx = ev.clientX - rect.left;
      const sy = ev.clientY - rect.top;
      const wx = (sx - this.transform.offsetX) / this.transform.scale;
      const wy = (sy - this.transform.offsetY) / this.transform.scale;

      let closest: Agent | null = null;
      let minDist = maxWorldDist;
      for (const ag of this.sim.agents) {
        const d = Math.hypot(ag.x - wx, ag.y - 6 - wy);
        if (d < minDist) {
          minDist = d;
          closest = ag;
        }
      }
      return closest;
    };

    this.sandboxCanvas.addEventListener('mousemove', (ev) => {
      const hit = findAgentNearPointer(ev, 42);
      this.hoveredAgentId = hit ? hit.id : null;
      this.sandboxCanvas.style.cursor = hit ? 'pointer' : 'crosshair';
    });

    this.sandboxCanvas.addEventListener('click', (ev) => {
      const hit = findAgentNearPointer(ev, 54);
      if (hit) {
        this.trackedAgentId = hit.id;
      }
    });

    this.sandboxCanvas.addEventListener('mouseleave', () => {
      this.hoveredAgentId = null;
    });
  }

  public handleResize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // 1. 主沙盒 Canvas
    const stageRect = this.sandboxCanvas.parentElement!.getBoundingClientRect();
    const sw = Math.max(320, Math.floor(stageRect.width));
    const sh = Math.max(240, Math.floor(stageRect.height));
    this.sandboxCanvas.width = Math.floor(sw * dpr);
    this.sandboxCanvas.height = Math.floor(sh * dpr);
    this.sandboxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.sandboxCtx.imageSmoothingEnabled = false;

    const padX = 18;
    const padY = 24;
    const scale = Math.min(
      (sw - padX * 2) / WORLD_WIDTH,
      (sh - padY * 2) / WORLD_HEIGHT
    );
    this.transform = {
      scale,
      offsetX: Math.floor((sw - WORLD_WIDTH * scale) * 0.5),
      offsetY: Math.floor((sh - WORLD_HEIGHT * scale) * 0.5),
      width: sw,
      height: sh,
    };

    // 2. 基尼曲线 Canvas (仅在图表 Tab 可见且尺寸 > 0 时更新)
    const giniRect = this.giniCanvas.parentElement!.getBoundingClientRect();
    if (giniRect.width > 20 && giniRect.height > 20) {
      const gw = Math.floor(giniRect.width);
      const gh = Math.floor(giniRect.height);
      this.giniCssW = gw;
      this.giniCssH = gh;
      this.giniCanvas.width = Math.floor(gw * dpr);
      this.giniCanvas.height = Math.floor(gh * dpr);
      this.giniCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // 3. 群体分布圆环 Canvas
    const stSize = 72;
    this.structureCanvas.width = Math.floor(stSize * dpr);
    this.structureCanvas.height = Math.floor(stSize * dpr);
    this.structureCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public render(dtSeconds: number): void {
    this.animClock += dtSeconds;
    this.frameCounter++;
    this.fpsTimer += dtSeconds;
    if (this.fpsTimer >= 0.5) {
      this.currentFps = Math.min(60, Math.round(this.frameCounter / this.fpsTimer));
      this.frameCounter = 0;
      this.fpsTimer = 0;
    }

    this.renderSandbox();
    if (this.activeTab === 'charts') {
      this.renderGiniChart();
      this.renderStructureRing();
    }
    this.updateDashboardDom();
  }

  private toScreen(wx: number, wy: number): { x: number; y: number } {
    return {
      x: Math.round(this.transform.offsetX + wx * this.transform.scale),
      y: Math.round(this.transform.offsetY + wy * this.transform.scale),
    };
  }

  // ==================== 左侧 2.5D 像素小镇渲染 ====================

  private renderSandbox(): void {
    const ctx = this.sandboxCtx;
    const { width, height, scale, offsetX, offsetY } = this.transform;

    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    if (this.sim.screenShake > 0.2) {
      const mag = this.sim.screenShake;
      const jx = Math.round((Math.random() - 0.5) * mag);
      const jy = Math.round((Math.random() - 0.5) * mag);
      ctx.translate(jx, jy);
    }

    this.drawEngineeringGrid(ctx, offsetX, offsetY, scale);
    this.drawIsometricPlazaAndRoads(ctx);
    this.drawCraters(ctx, scale);

    this.drawAncientTrees(ctx, scale, 'upper');
    this.drawLandmarkLodgeGate(ctx, LANDMARKS.lodge, scale);
    this.drawLandmarkGallows(ctx, LANDMARKS.gallows, scale);
    this.drawLandmarkExchange(ctx, LANDMARKS.exchange, scale);
    this.drawLandmarkShelter(ctx, LANDMARKS.shelter, scale);
    this.drawAncientTrees(ctx, scale, 'lower');

    this.drawFallenRemains(ctx, scale);
    this.drawTradeLinks(ctx);
    this.drawAliveAgents(ctx, scale);
    this.drawLandmarkLabelsTopLayer(ctx, scale);
    this.drawTrackedReticleOverlay(ctx, scale);
    this.drawMeteorWarningAndExplosions(ctx, scale);

    if (this.sim.inflationFlash > 0.05) {
      ctx.strokeStyle = PALETTE.warnAmber;
      ctx.lineWidth = 3;
      ctx.strokeRect(4, 4, width - 8, height - 8);
    }

    ctx.restore();
  }

  private drawEngineeringGrid(
    ctx: CanvasRenderingContext2D,
    ox: number,
    oy: number,
    scale: number
  ): void {
    const w = WORLD_WIDTH * scale;
    const h = WORLD_HEIGHT * scale;

    ctx.strokeStyle = PALETTE.gridMinor;
    ctx.lineWidth = 1;
    const subStep = 40 * scale;
    ctx.beginPath();
    for (let x = ox; x <= ox + w + 0.5; x += subStep) {
      const px = Math.floor(x) + 0.5;
      ctx.moveTo(px, oy);
      ctx.lineTo(px, oy + h);
    }
    for (let y = oy; y <= oy + h + 0.5; y += subStep) {
      const py = Math.floor(y) + 0.5;
      ctx.moveTo(ox, py);
      ctx.lineTo(ox + w, py);
    }
    ctx.stroke();

    const cols = ['A', 'B', 'C', 'D', 'E', 'F'];
    const rows = 5;
    const cellW = w / cols.length;
    const cellH = h / rows;

    ctx.strokeStyle = PALETTE.gridMajor;
    ctx.beginPath();
    for (let c = 0; c <= cols.length; c++) {
      const px = Math.floor(ox + c * cellW) + 0.5;
      ctx.moveTo(px, oy);
      ctx.lineTo(px, oy + h);
    }
    for (let r = 0; r <= rows; r++) {
      const py = Math.floor(oy + r * cellH) + 0.5;
      ctx.moveTo(ox, py);
      ctx.lineTo(ox + w, py);
    }
    ctx.stroke();

    ctx.fillStyle = '#28323e';
    ctx.font = '10px monospace';
    for (let c = 0; c < cols.length; c++) {
      for (let r = 0; r < rows; r++) {
        ctx.fillText(
          `${cols[c]}-${r + 1}`,
          Math.floor(ox + c * cellW + 6),
          Math.floor(oy + r * cellH + 13)
        );
      }
    }

    ctx.strokeStyle = PALETTE.coldCyan;
    ctx.strokeRect(Math.floor(ox) + 0.5, Math.floor(oy) + 0.5, Math.floor(w), Math.floor(h));
  }

  private drawIsometricPlazaAndRoads(ctx: CanvasRenderingContext2D): void {
    const center = this.toScreen(500, 325);
    const lodge = this.toScreen(LANDMARKS.lodge.x, LANDMARKS.lodge.y + 28);
    const gallows = this.toScreen(LANDMARKS.gallows.x + 25, LANDMARKS.gallows.y + 18);
    const exchange = this.toScreen(LANDMARKS.exchange.x - 25, LANDMARKS.exchange.y + 18);
    const shelter = this.toScreen(LANDMARKS.shelter.x, LANDMARKS.shelter.y - 22);

    ctx.strokeStyle = PALETTE.roadFill;
    ctx.lineWidth = Math.max(10, Math.round(18 * this.transform.scale));
    ctx.beginPath();
    ctx.moveTo(lodge.x, lodge.y);
    ctx.lineTo(center.x, center.y);
    ctx.lineTo(shelter.x, shelter.y);
    ctx.moveTo(gallows.x, gallows.y);
    ctx.lineTo(center.x, center.y);
    ctx.lineTo(exchange.x, exchange.y);
    ctx.stroke();

    ctx.save();
    ctx.strokeStyle = PALETTE.roadEdge;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(lodge.x, lodge.y);
    ctx.lineTo(shelter.x, shelter.y);
    ctx.moveTo(gallows.x, gallows.y);
    ctx.lineTo(exchange.x, exchange.y);
    ctx.stroke();
    ctx.restore();

    const rx = Math.round(92 * this.transform.scale);
    const ry = Math.round(52 * this.transform.scale);
    ctx.fillStyle = '#151a21';
    ctx.strokeStyle = PALETTE.coldCyan;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(center.x, center.y - ry);
    ctx.lineTo(center.x + rx, center.y);
    ctx.lineTo(center.x, center.y + ry);
    ctx.lineTo(center.x - rx, center.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#222c36';
    ctx.beginPath();
    ctx.moveTo(center.x, center.y - Math.round(ry * 0.6));
    ctx.lineTo(center.x + Math.round(rx * 0.6), center.y);
    ctx.lineTo(center.x, center.y + Math.round(ry * 0.6));
    ctx.lineTo(center.x - Math.round(rx * 0.6), center.y);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = '#3e5c5a';
    ctx.font = '9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CENTRAL AGORA // 博弈广场', center.x, center.y + 3);
    ctx.textAlign = 'left';
  }

  private drawCraters(ctx: CanvasRenderingContext2D, scale: number): void {
    for (const c of this.sim.craters) {
      const p = this.toScreen(c.x, c.y);
      const rx = Math.max(10, Math.round(c.radius * scale * 1.25));
      const ry = Math.max(6, Math.round(c.radius * scale * 0.72));

      ctx.fillStyle = '#181416';
      ctx.fillRect(p.x - rx, p.y - ry, rx * 2, ry * 2);
      ctx.strokeStyle = '#472522';
      ctx.lineWidth = 1;
      ctx.strokeRect(p.x - rx + 0.5, p.y - ry + 0.5, rx * 2 - 1, ry * 2 - 1);

      const irx = Math.round(rx * 0.6);
      const iry = Math.round(ry * 0.6);
      ctx.fillStyle = '#0c0d10';
      ctx.fillRect(p.x - irx, p.y - iry, irx * 2, iry * 2);

      ctx.fillStyle = PALETTE.oxideRed;
      ctx.fillRect(p.x - 3, p.y - 1, 2, 2);
      ctx.fillRect(p.x + 2, p.y + 1, 2, 2);

      ctx.fillStyle = '#5f3530';
      ctx.font = '9px monospace';
      ctx.fillText(`CRATER[${c.sector}]`, p.x - rx, p.y + ry + 10);
    }
  }

  private drawAncientTrees(
    ctx: CanvasRenderingContext2D,
    scale: number,
    band: 'upper' | 'lower'
  ): void {
    for (const tree of ANCIENT_TREES) {
      if (band === 'upper' && tree.y > 320) continue;
      if (band === 'lower' && tree.y <= 320) continue;

      const p = this.toScreen(tree.x, tree.y);
      const s = Math.max(0.65, scale * tree.scale);
      const u = Math.max(2, Math.round(4 * s));

      ctx.fillStyle = '#0b0d10';
      ctx.fillRect(p.x - u * 2, p.y + u, u * 5, u * 2);

      ctx.fillStyle = '#2d2622';
      ctx.fillRect(p.x - u, p.y - u * 2, u * 2, u * 4);

      ctx.fillStyle = '#233836';
      ctx.fillRect(p.x - u * 4, p.y - u * 5, u * 8, u * 3);
      ctx.fillStyle = '#2f4b48';
      ctx.fillRect(p.x - u * 3, p.y - u * 7, u * 6, u * 3);
      ctx.fillStyle = PALETTE.coldCyan;
      ctx.fillRect(p.x - u * 2, p.y - u * 8, u * 4, u * 2);
    }
  }

  private drawIsoBox(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    w: number,
    d: number,
    h: number,
    topColor: string,
    leftColor: string,
    rightColor: string,
    strokeColor: string
  ): void {
    ctx.beginPath();
    ctx.moveTo(cx, cy - h - d);
    ctx.lineTo(cx + w, cy - h);
    ctx.lineTo(cx, cy - h + d);
    ctx.lineTo(cx - w, cy - h);
    ctx.closePath();
    ctx.fillStyle = topColor;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - w, cy - h);
    ctx.lineTo(cx, cy - h + d);
    ctx.lineTo(cx, cy + d);
    ctx.lineTo(cx - w, cy);
    ctx.closePath();
    ctx.fillStyle = leftColor;
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + w, cy - h);
    ctx.lineTo(cx, cy - h + d);
    ctx.lineTo(cx, cy + d);
    ctx.lineTo(cx + w, cy);
    ctx.closePath();
    ctx.fillStyle = rightColor;
    ctx.fill();
    ctx.stroke();
  }

  private drawBuildingLabel(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    title: string,
    sub: string,
    accentColor: string
  ): void {
    ctx.font = 'bold 10px monospace';
    const tw = Math.max(ctx.measureText(title).width, ctx.measureText(sub).width) + 12;
    const bx = Math.round(x - tw / 2);
    const by = Math.round(y);

    ctx.fillStyle = '#101216';
    ctx.fillRect(bx, by, tw, 24);
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, tw - 1, 23);

    ctx.fillStyle = accentColor;
    ctx.textAlign = 'center';
    ctx.fillText(title, x, by + 10);
    ctx.fillStyle = PALETTE.textMain;
    ctx.font = '9px monospace';
    ctx.fillText(sub, x, by + 20);
    ctx.textAlign = 'left';
  }

  private drawLandmarkLodgeGate(
    ctx: CanvasRenderingContext2D,
    lm: Landmark,
    scale: number
  ): void {
    const p = this.toScreen(lm.x, lm.y);
    const s = Math.max(0.7, scale);

    this.drawIsoBox(
      ctx,
      p.x,
      p.y + Math.round(10 * s),
      Math.round(52 * s),
      Math.round(24 * s),
      Math.round(8 * s),
      '#202832',
      '#171d25',
      '#13181f',
      PALETTE.coldCyan
    );
    this.drawIsoBox(
      ctx,
      p.x - Math.round(26 * s),
      p.y + Math.round(2 * s),
      Math.round(12 * s),
      Math.round(8 * s),
      Math.round(30 * s),
      '#2a393c',
      '#1e292c',
      '#162022',
      PALETTE.coldCyan
    );
    this.drawIsoBox(
      ctx,
      p.x + Math.round(26 * s),
      p.y + Math.round(2 * s),
      Math.round(12 * s),
      Math.round(8 * s),
      Math.round(30 * s),
      '#2a393c',
      '#1e292c',
      '#162022',
      PALETTE.coldCyan
    );
    ctx.fillStyle = '#243436';
    ctx.strokeStyle = PALETTE.coldCyan;
    ctx.fillRect(
      p.x - Math.round(34 * s),
      p.y - Math.round(34 * s),
      Math.round(68 * s),
      Math.round(9 * s)
    );
    ctx.strokeRect(
      p.x - Math.round(34 * s) + 0.5,
      p.y - Math.round(34 * s) + 0.5,
      Math.round(68 * s) - 1,
      Math.round(9 * s) - 1
    );

    ctx.fillStyle = PALETTE.passGreen;
    ctx.fillRect(p.x - 4, p.y - Math.round(31 * s), 8, 3);
  }

  private drawLandmarkGallows(
    ctx: CanvasRenderingContext2D,
    lm: Landmark,
    scale: number
  ): void {
    const p = this.toScreen(lm.x, lm.y);
    const s = Math.max(0.7, scale);
    const anim = this.sim.gallowsAnim;

    if (anim) {
      const progress = anim.timer / anim.maxTimer;
      const haloR = Math.round((34 + progress * 48) * s);
      ctx.strokeStyle = PALETTE.oxideRed;
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x - haloR, p.y - haloR, haloR * 2, haloR * 1.4);
    }

    this.drawIsoBox(
      ctx,
      p.x,
      p.y + Math.round(12 * s),
      Math.round(42 * s),
      Math.round(22 * s),
      Math.round(12 * s),
      anim ? '#3a1c1a' : '#242024',
      '#1a171a',
      '#141215',
      anim ? PALETTE.oxideRed : '#5a3330'
    );

    const postH = Math.round(42 * s);
    const halfSpan = Math.round(12 * s);
    ctx.fillStyle = '#4e2d28';
    ctx.fillRect(p.x - halfSpan - 3, p.y - postH, 4, postH);
    ctx.fillRect(p.x + halfSpan - 1, p.y - postH, 4, postH);
    ctx.fillRect(p.x - halfSpan - 5, p.y - postH - 4, halfSpan * 2 + 10, 5);

    let bladeDropRatio = 0;
    if (anim) {
      bladeDropRatio = anim.timer < 0.22 ? anim.timer / 0.22 : 1;
    }
    const bladeTopY =
      p.y - postH + 3 + Math.round(bladeDropRatio * (postH - Math.round(13 * s)));

    ctx.fillStyle = anim ? '#e65343' : '#aeb7c2';
    ctx.beginPath();
    ctx.moveTo(p.x - halfSpan + 2, bladeTopY);
    ctx.lineTo(p.x + halfSpan - 1, bladeTopY);
    ctx.lineTo(p.x + halfSpan - 1, bladeTopY + Math.round(9 * s));
    ctx.lineTo(p.x - halfSpan + 2, bladeTopY + Math.round(4 * s));
    ctx.closePath();
    ctx.fill();
  }

  private drawLandmarkExchange(
    ctx: CanvasRenderingContext2D,
    lm: Landmark,
    scale: number
  ): void {
    const p = this.toScreen(lm.x, lm.y);
    const s = Math.max(0.7, scale);
    const active = this.sim.lifeExchangeTicks > 0;

    this.drawIsoBox(
      ctx,
      p.x,
      p.y + Math.round(12 * s),
      Math.round(46 * s),
      Math.round(24 * s),
      Math.round(22 * s),
      active ? '#3a2b16' : '#1f262e',
      '#181e25',
      '#13181e',
      active ? PALETTE.warnAmber : PALETTE.coldCyan
    );

    this.drawIsoBox(
      ctx,
      p.x,
      p.y - Math.round(10 * s),
      Math.round(26 * s),
      Math.round(14 * s),
      Math.round(14 * s),
      '#2d383a',
      '#222a2c',
      '#1a2123',
      PALETTE.warnAmber
    );
  }

  private drawLandmarkShelter(
    ctx: CanvasRenderingContext2D,
    lm: Landmark,
    scale: number
  ): void {
    const p = this.toScreen(lm.x, lm.y);
    const s = Math.max(0.7, scale);
    const alertOn = this.sim.laws.law01_meteor && this.sim.deception_level >= 75;

    this.drawIsoBox(
      ctx,
      p.x,
      p.y + Math.round(10 * s),
      Math.round(48 * s),
      Math.round(22 * s),
      Math.round(14 * s),
      '#1d2a26',
      '#16201d',
      '#121917',
      alertOn ? PALETTE.passGreen : PALETTE.coldCyan
    );

    ctx.fillStyle = '#0e1115';
    ctx.strokeStyle = alertOn ? PALETTE.passGreen : '#435855';
    ctx.fillRect(
      p.x - Math.round(12 * s),
      p.y - Math.round(8 * s),
      Math.round(24 * s),
      Math.round(16 * s)
    );
    ctx.strokeRect(
      p.x - Math.round(12 * s) + 0.5,
      p.y - Math.round(8 * s) + 0.5,
      Math.round(24 * s) - 1,
      Math.round(16 * s) - 1
    );
  }

  /**
   * 建筑标题铭牌置于顶层绘制，防止被聚集小人的气泡或连线文字遮挡
   */
  private drawLandmarkLabelsTopLayer(ctx: CanvasRenderingContext2D, scale: number): void {
    const s = Math.max(0.7, scale);

    const pLodge = this.toScreen(LANDMARKS.lodge.x, LANDMARKS.lodge.y);
    this.drawBuildingLabel(
      ctx,
      pLodge.x,
      pLodge.y - Math.round(64 * s),
      'LODGE GATE // 大宅门',
      `GEN-${this.sim.generation} SPAWN GATE`,
      PALETTE.coldCyan
    );

    const pGallows = this.toScreen(LANDMARKS.gallows.x, LANDMARKS.gallows.y);
    const anim = this.sim.gallowsAnim;
    const cd = this.sim.laws.law02_richest_exec
      ? `EXEC IN ${300 - (this.sim.round % 300)}r`
      : 'LAW-02 OFF';
    this.drawBuildingLabel(
      ctx,
      pGallows.x,
      pGallows.y - Math.round(72 * s),
      'THE GALLOWS // 断头台',
      anim ? `EXECUTED: ${anim.victimId}` : cd,
      this.sim.laws.law02_richest_exec || anim ? PALETTE.oxideRed : PALETTE.coldCyan
    );

    const pExchange = this.toScreen(LANDMARKS.exchange.x, LANDMARKS.exchange.y);
    const exActive = this.sim.lifeExchangeTicks > 0;
    this.drawBuildingLabel(
      ctx,
      pExchange.x,
      pExchange.y - Math.round(66 * s),
      'EXCHANGE // 交易所',
      exActive ? `LIFE MARKET [${this.sim.lifeExchangeTicks}r]` : 'GOLD & LIFE DESK',
      PALETTE.warnAmber
    );

    const pShelter = this.toScreen(LANDMARKS.shelter.x, LANDMARKS.shelter.y);
    const alertOn = this.sim.laws.law01_meteor && this.sim.deception_level >= 75;
    this.drawBuildingLabel(
      ctx,
      pShelter.x,
      pShelter.y + Math.round(26 * s),
      'SHELTER // 避难所',
      alertOn ? 'BUNKER ALERT OPEN' : 'FALLOUT BUNKER',
      PALETTE.passGreen
    );
  }

  private drawFallenRemains(ctx: CanvasRenderingContext2D, scale: number): void {
    const px = Math.max(2, Math.round(2 * scale));
    for (const ag of this.sim.agents) {
      if (ag.is_alive) continue;
      const p = this.toScreen(ag.x, ag.y);

      // 地面像素投影与土堆
      ctx.fillStyle = '#090b0e';
      ctx.fillRect(p.x - px * 3, p.y + px, px * 6, px * 2);
      ctx.fillStyle = '#252b34';
      ctx.fillRect(p.x - px * 3, p.y, px * 6, px);

      // 像素石碑轮廓（带暗色描边）
      ctx.fillStyle = '#0b0e12';
      ctx.fillRect(p.x - px * 2 - 1, p.y - px * 5 - 1, px * 4 + 2, px * 5 + 2);
      ctx.fillStyle = '#4c5663';
      ctx.fillRect(p.x - px * 2, p.y - px * 4, px * 4, px * 4);
      ctx.fillRect(p.x - px, p.y - px * 5, px * 2, px);

      // 碑面高光与死因印记
      ctx.fillStyle = '#687585';
      ctx.fillRect(p.x - px, p.y - px * 4, px, px);
      ctx.fillStyle =
        ag.death_cause === 'meteor' || ag.death_cause === 'gallows'
          ? PALETTE.oxideRed
          : '#2b323c';
      ctx.fillRect(p.x - Math.floor(px * 0.5), p.y - px * 3, px, px * 2);
      ctx.fillRect(p.x - px, p.y - px * 2 - Math.floor(px * 0.5), px * 2, Math.max(1, Math.floor(px * 0.6)));
    }
  }

  private drawTradeLinks(ctx: CanvasRenderingContext2D): void {
    const placedLabels: Array<{ x: number; y: number }> = [];
    const maxLabels = 3;

    // 1. 先绘制全部彩色连线
    for (const link of this.sim.links) {
      const p1 = this.toScreen(link.x1, link.y1 - 4);
      const p2 = this.toScreen(link.x2, link.y2 - 4);

      ctx.save();
      if (link.kind === 'deception') {
        ctx.strokeStyle = PALETTE.oxideRed;
        ctx.lineWidth = 1.6;
      } else if (link.kind === 'honest') {
        ctx.strokeStyle = PALETTE.passGreen;
        ctx.lineWidth = 1.1;
      } else if (link.kind === 'secret') {
        ctx.strokeStyle = PALETTE.secretPurple;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
      } else {
        ctx.strokeStyle = PALETTE.warnAmber;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([2, 2]);
      }

      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      ctx.restore();
    }

    // 2. 仅给最新且不互相重叠的最多 3 条连线绘制文字标签，根治 Lying! 满屏叠字
    for (let i = this.sim.links.length - 1; i >= 0 && placedLabels.length < maxLabels; i--) {
      const link = this.sim.links[i];
      if (!link.label) continue;

      const p1 = this.toScreen(link.x1, link.y1 - 4);
      const p2 = this.toScreen(link.x2, link.y2 - 4);
      const mx = Math.round((p1.x + p2.x) * 0.5);
      const my = Math.round((p1.y + p2.y) * 0.5) - 6;

      const tooClose = placedLabels.some((pt) => Math.hypot(pt.x - mx, pt.y - my) < 68);
      if (tooClose) continue;
      placedLabels.push({ x: mx, y: my });

      ctx.save();
      ctx.font = 'bold 9px monospace';
      const tw = ctx.measureText(link.label).width + 6;
      ctx.fillStyle = '#101216';
      ctx.fillRect(mx - tw / 2, my - 8, tw, 11);
      ctx.fillStyle =
        link.kind === 'deception'
          ? PALETTE.oxideRed
          : link.kind === 'secret'
            ? '#b983db'
            : PALETTE.warnAmber;
      ctx.textAlign = 'center';
      ctx.fillText(link.label, mx, my);
      ctx.restore();
    }
  }

  /**
   * 绘制 8x11 像素小人精灵（含双帧迈腿动画、左右朝向、基因风衣、VIP皇冠与暗产公文包）
   */
  private drawPixelAgentSprite(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    px: number,
    ag: Agent,
    coatMain: string,
    coatShade: string,
    isFraudster: boolean,
    phaseOffset: number
  ): void {
    const speed = Math.hypot(ag.vx, ag.vy);
    const isMoving = !this.sim.paused && speed > 4;
    const walkFreq = 6.5 + ag.fear * 5.5;
    const stepPhase = isMoving ? Math.floor(this.animClock * walkFreq + phaseOffset) % 4 : 0;
    const bobY = stepPhase === 1 || stepPhase === 3 ? -Math.max(1, Math.floor(px * 0.5)) : 0;
    const facing = ag.vx < -2 ? -1 : 1; // -1 朝左, 1 朝右

    // 锚点对齐脚底 (x, y + 2*px)
    const ox = x;
    const oy = y + bobY;

    // 1. 脚下像素地面阴影（不随身体上下弹跳）
    ctx.fillStyle = 'rgba(6, 8, 11, 0.78)';
    ctx.fillRect(ox - px * 3, y + px * 2, px * 6, px * 2);

    // 2. 双腿与行走交替迈步帧
    ctx.fillStyle = '#1b2029';
    if (stepPhase === 1) {
      // 左脚前跨、右脚后蹬
      ctx.fillRect(ox - px * 2, oy + px, px, px * 2);
      ctx.fillRect(ox + px, oy, px, px * 2);
    } else if (stepPhase === 3) {
      // 右脚前跨、左脚后蹬
      ctx.fillRect(ox - px * 2, oy, px, px * 2);
      ctx.fillRect(ox + px, oy + px, px, px * 2);
    } else {
      // 站立/并步
      ctx.fillRect(ox - px * 2, oy + px, px, px * 2);
      ctx.fillRect(ox + px, oy + px, px, px * 2);
    }

    // 3. 躯干风衣（带 1px 暗色外描边增强深色背景上的清晰轮廓）
    ctx.fillStyle = '#090b0f';
    ctx.fillRect(ox - px * 3 - 1, oy - px * 3 - 1, px * 6 + 2, px * 4 + 2);

    // 风衣主色与侧边阴影
    ctx.fillStyle = coatMain;
    ctx.fillRect(ox - px * 2, oy - px * 3, px * 4, px * 4);
    ctx.fillStyle = coatShade;
    if (facing > 0) {
      ctx.fillRect(ox - px * 2, oy - px * 3, px, px * 4);
    } else {
      ctx.fillRect(ox + px, oy - px * 3, px, px * 4);
    }

    // 领带 / VIP 金领点缀
    ctx.fillStyle = ag.is_member ? PALETTE.warnAmber : '#cfd7e0';
    ctx.fillRect(ox + (facing > 0 ? 0 : -px), oy - px * 3, px, px * 2);

    // 双臂摆动
    const armSwing = stepPhase === 1 ? px : stepPhase === 3 ? -px : 0;
    ctx.fillStyle = coatShade;
    ctx.fillRect(ox - px * 3, oy - px * 2 + (armSwing > 0 ? 0 : 1), px, px * 2);
    ctx.fillRect(ox + px * 2, oy - px * 2 + (armSwing < 0 ? 0 : 1), px, px * 2);

    // 地下暗产持有者：手边拎着暗紫色秘密公文包/钱袋
    if (ag.secret_gold >= 5) {
      const bagX = facing > 0 ? ox + px * 2 : ox - px * 4;
      const bagY = oy - px + (stepPhase === 1 ? 1 : 0);
      ctx.fillStyle = '#090b0f';
      ctx.fillRect(bagX - 1, bagY - 1, px * 2 + 2, px * 2 + 2);
      ctx.fillStyle = PALETTE.secretPurple;
      ctx.fillRect(bagX, bagY, px * 2, px * 2);
      ctx.fillStyle = '#caa0e8';
      ctx.fillRect(bagX, bagY, px, Math.max(1, Math.floor(px * 0.5)));
    }

    // 4. 头部与脸部像素（含外描边）
    ctx.fillStyle = '#090b0f';
    ctx.fillRect(ox - px * 2 - 1, oy - px * 7 - 1, px * 4 + 2, px * 4 + 2);

    // 复古低饱和肤色
    ctx.fillStyle = '#d4c1ae';
    ctx.fillRect(ox - px * 2, oy - px * 6, px * 4, px * 3);

    // 发型 / 欺诈者兜帽帽檐
    if (isFraudster) {
      ctx.fillStyle = '#331515';
      ctx.fillRect(ox - px * 3, oy - px * 7, px * 6, px); // 低檐压帽
      ctx.fillRect(ox - px * 2, oy - px * 8, px * 4, px);
    } else {
      ctx.fillStyle = '#252c36';
      ctx.fillRect(ox - px * 2, oy - px * 7, px * 4, px);
      // 后脑勺发梢随朝向偏移
      ctx.fillRect(facing > 0 ? ox - px * 2 : ox + px, oy - px * 6, px, px * 2);
    }

    // 双眼像素（中间留鼻梁间距，随行走朝向向左或向右看）
    const eyeCol = isFraudster ? '#59110e' : '#11151b';
    const eyeW = Math.max(1, Math.floor(px * 0.75));
    const eyeH = Math.max(2, px);
    ctx.fillStyle = eyeCol;
    if (facing > 0) {
      ctx.fillRect(ox - Math.floor(px * 0.4), oy - px * 5, eyeW, eyeH);
      ctx.fillRect(ox + px, oy - px * 5, eyeW, eyeH);
    } else {
      ctx.fillRect(ox - px - eyeW, oy - px * 5, eyeW, eyeH);
      ctx.fillRect(ox + Math.floor(px * 0.4) - eyeW, oy - px * 5, eyeW, eyeH);
    }

    // 5. VIP 金卡会员：头顶像素三齿皇冠
    if (ag.is_member) {
      const crownY = oy - px * 9;
      ctx.fillStyle = '#090b0f';
      ctx.fillRect(ox - px * 2 - 1, crownY - 1, px * 4 + 2, px * 2 + 1);
      ctx.fillStyle = PALETTE.warnAmber;
      ctx.fillRect(ox - px * 2, crownY + px, px * 4, px);
      ctx.fillStyle = '#f0ba59';
      ctx.fillRect(ox - px * 2, crownY, px, px);
      ctx.fillRect(ox - Math.floor(px * 0.5), crownY, px, px);
      ctx.fillRect(ox + px, crownY, px, px);
    }

    // 6. 极度恐慌时头侧冒出像素冷汗滴
    if (ag.fear >= 0.72 && Math.floor(this.animClock * 5 + phaseOffset) % 2 === 0) {
      ctx.fillStyle = '#7bb8d4';
      const sweatX = facing > 0 ? ox - px * 3 : ox + px * 2;
      ctx.fillRect(sweatX, oy - px * 6, Math.max(2, px), Math.max(2, px));
    }
  }

  private drawAliveAgents(ctx: CanvasRenderingContext2D, scale: number): void {
    const alive = [...this.sim.getAliveAgents()].sort((a, b) => a.y - b.y);
    const peace = this.sim.isBaselinePeace();

    let richestId: string | null = null;
    let maxGold = -Infinity;
    for (const ag of alive) {
      if (ag.gold > maxGold) {
        maxGold = ag.gold;
        richestId = ag.id;
      }
    }

    const px = Math.max(2, Math.round(2.1 * scale));

    for (const ag of alive) {
      const p = this.toScreen(ag.x, ag.y);
      const isHovered = ag.id === this.hoveredAgentId;
      const isTracked = ag.id === this.trackedAgentId;
      const isRichest = ag.id === richestId && this.sim.laws.law02_richest_exec;

      const idNum = Number(ag.id.slice(-3)) || 1;
      const isFraudster = !peace && (ag.recent_lied > 1 || ag.lying_tendency >= 0.58);

      let coatMain = PALETTE.passGreen;
      let coatShade = '#1e4734';
      if (!peace) {
        if (isFraudster) {
          coatMain = PALETTE.oxideRed;
          coatShade = '#72231a';
        } else if (ag.lying_tendency > 0.38) {
          coatMain = PALETTE.coldCyan;
          coatShade = '#293e3d';
        }
      }

      // 账面首富在 LAW-02 下脚底亮氧化红高危圈
      if (isRichest) {
        ctx.strokeStyle = PALETTE.oxideRed;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(p.x - px * 4, p.y - px * 8, px * 8, px * 11);
      }

      // 悬停高亮外框
      if (isHovered && !isTracked) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(p.x - px * 4 - 2, p.y - px * 9, px * 8 + 4, px * 12 + 2);
      }

      // 绘制像素小人本体
      this.drawPixelAgentSprite(
        ctx,
        p.x,
        p.y,
        px,
        ag,
        coatMain,
        coatShade,
        isFraudster,
        idNum * 0.7
      );

      const headTopY = p.y - (ag.is_member ? px * 10 : px * 8);

      // 默认隐藏普通小人编号，仅在悬停（或由锁定准星绘制）时显示，彻底消除 40 人叠字遮挡
      if (isHovered && !isTracked) {
        ctx.font = 'bold 10px monospace';
        const idW = ctx.measureText(ag.id).width + 8;
        ctx.fillStyle = '#101216';
        ctx.fillRect(Math.round(p.x - idW / 2), headTopY - 13, idW, 12);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(ag.id, p.x, headTopY - 4);
      }

      if (ag.bubble_text && ag.bubble_ttl > 0) {
        this.drawAgentBubble(ctx, p.x, headTopY - (isHovered ? 16 : 6), ag.bubble_text);
      }
      ctx.textAlign = 'left';
    }
  }

  /**
   * 为当前被玩家点击盯梢的单个像素小人绘制高辨识度动态锁定准星
   */
  private drawTrackedReticleOverlay(ctx: CanvasRenderingContext2D, scale: number): void {
    if (!this.trackedAgentId) return;
    const target = this.sim.agents.find((a) => a.id === this.trackedAgentId);
    if (!target) return;

    const p = this.toScreen(target.x, target.y);
    const px = Math.max(2, Math.round(2.1 * scale));
    const pulse = Math.round(Math.sin(this.animClock * 7) * 2);
    const halfW = px * 5 + pulse;
    const topY = p.y - px * 10 - pulse;
    const botY = p.y + px * 4 + pulse;
    const corner = 6;

    ctx.save();
    ctx.strokeStyle = '#f3c16f';
    ctx.lineWidth = 2;

    // 四角工程瞄准折线，完整包住像素小人全身
    ctx.beginPath();
    // 左上
    ctx.moveTo(p.x - halfW, topY + corner);
    ctx.lineTo(p.x - halfW, topY);
    ctx.lineTo(p.x - halfW + corner, topY);
    // 右上
    ctx.moveTo(p.x + halfW - corner, topY);
    ctx.lineTo(p.x + halfW, topY);
    ctx.lineTo(p.x + halfW, topY + corner);
    // 右下
    ctx.moveTo(p.x + halfW, botY - corner);
    ctx.lineTo(p.x + halfW, botY);
    ctx.lineTo(p.x + halfW - corner, botY);
    // 左下
    ctx.moveTo(p.x - halfW + corner, botY);
    ctx.lineTo(p.x - halfW, botY);
    ctx.lineTo(p.x - halfW, botY - corner);
    ctx.stroke();

    // 专属反色高亮铭牌（使用全字体清晰兼容字符，避免豆腐块）
    const tag = `LOCK ${target.id} $${Math.round(target.gold)}`;
    ctx.font = 'bold 10px monospace';
    const tw = ctx.measureText(tag).width + 10;
    ctx.fillStyle = PALETTE.warnAmber;
    ctx.fillRect(p.x - tw / 2, botY + 4, tw, 14);
    ctx.fillStyle = '#101216';
    ctx.textAlign = 'center';
    ctx.fillText(tag, p.x, botY + 14);
    ctx.restore();
  }

  private drawAgentBubble(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string
  ): void {
    ctx.font = 'bold 10px monospace';
    const padX = 5;
    const tw = Math.ceil(ctx.measureText(text).width) + padX * 2;
    const bh = 15;
    const bx = Math.round(x - tw / 2);
    const by = Math.round(y - bh);

    const isWarn = text === 'Lying!' || text.includes('卷款') || text.includes('崩盘');
    const borderCol = isWarn ? PALETTE.oxideRed : PALETTE.warnAmber;

    ctx.fillStyle = '#101216';
    ctx.fillRect(bx, by, tw, bh);
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, tw - 1, bh - 1);

    ctx.fillStyle = isWarn ? '#f07163' : '#f0bc68';
    ctx.textAlign = 'center';
    ctx.fillText(text, x, by + 11);
  }

  private drawMeteorWarningAndExplosions(
    ctx: CanvasRenderingContext2D,
    scale: number
  ): void {
    const target = this.sim.pendingMeteorTarget;
    if (target && this.sim.laws.law01_meteor) {
      const p = this.toScreen(target.x, target.y);
      const pulse = 0.75 + Math.sin(this.animClock * 10) * 0.25;
      const rad = Math.round(52 * scale * pulse);

      ctx.save();
      ctx.strokeStyle = PALETTE.oxideRed;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.stroke();

      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.round(rad * 1.35), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.moveTo(p.x - rad - 10, p.y);
      ctx.lineTo(p.x + rad + 10, p.y);
      ctx.moveTo(p.x, p.y - rad - 10);
      ctx.lineTo(p.x, p.y + rad + 10);
      ctx.stroke();

      const alertBanner = `[ 预警：陨石即将坠落 // ${target.sector} ]`;
      ctx.font = 'bold 11px monospace';
      const bw = ctx.measureText(alertBanner).width + 16;
      ctx.fillStyle = PALETTE.oxideRed;
      ctx.fillRect(p.x - bw / 2, p.y - rad - 28, bw, 18);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(alertBanner, p.x, p.y - rad - 15);
      ctx.restore();
    }

    for (const exp of this.sim.explosions) {
      const p = this.toScreen(exp.x, exp.y);
      const progress = exp.timer / exp.maxTimer;

      ctx.save();
      if (progress < 0.22) {
        const dropT = progress / 0.22;
        const startX = p.x + Math.round((1 - dropT) * 140 * scale);
        const startY = p.y - Math.round((1 - dropT) * 240 * scale);
        ctx.strokeStyle = PALETTE.warnAmber;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(startX + 35, startY - 60);
        ctx.lineTo(startX, startY);
        ctx.stroke();

        ctx.fillStyle = PALETTE.oxideRed;
        ctx.fillRect(startX - 8, startY - 8, 16, 16);
      }

      const shockR = Math.round((18 + progress * 115) * scale);
      ctx.strokeStyle = progress < 0.5 ? PALETTE.warnAmber : PALETTE.oxideRed;
      ctx.lineWidth = Math.max(1, Math.round(3 * (1 - progress)));
      ctx.beginPath();
      ctx.arc(p.x, p.y, shockR, 0, Math.PI * 2);
      ctx.stroke();

      for (const part of exp.particles) {
        const px = Math.round(p.x + part.dx * scale);
        const py = Math.round(p.y + part.dy * scale);
        ctx.fillStyle = part.color;
        ctx.fillRect(px, py, part.size, part.size);
      }

      if (progress < 0.75) {
        ctx.font = 'bold 11px monospace';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(
          `IMPACT ${exp.sector} (-${exp.casualties} KIA)`,
          p.x,
          p.y - Math.round(28 * scale)
        );
      }
      ctx.restore();
    }
  }

  // ==================== 右侧图表与监控 DOM 更新 ====================

  private renderGiniChart(): void {
    const ctx = this.giniCtx;
    const w = this.giniCssW;
    const h = this.giniCssH;
    if (w <= 0 || h <= 0) return;

    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#1f2630';
    ctx.lineWidth = 1;
    ctx.font = '9px monospace';
    ctx.fillStyle = PALETTE.textDim;

    for (const mark of [0.25, 0.5, 0.75]) {
      const y = Math.floor(h - mark * (h - 14) - 7) + 0.5;
      ctx.beginPath();
      ctx.moveTo(28, y);
      ctx.lineTo(w - 6, y);
      ctx.stroke();
      ctx.fillText(mark.toFixed(2), 4, y + 3);
    }

    const warnY = Math.floor(h - 0.6 * (h - 14) - 7) + 0.5;
    ctx.save();
    ctx.strokeStyle = '#5c2622';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(28, warnY);
    ctx.lineTo(w - 6, warnY);
    ctx.stroke();
    ctx.restore();

    const hist = this.sim.giniHistory;
    if (hist.length === 0) return;

    const plotLeft = 30;
    const plotW = Math.max(10, w - plotLeft - 10);
    const plotBottom = h - 7;
    const plotH = h - 14;

    ctx.fillStyle = 'rgba(62, 92, 90, 0.22)';
    ctx.beginPath();
    ctx.moveTo(plotLeft, plotBottom);
    for (let i = 0; i < hist.length; i++) {
      const ratio = hist.length === 1 ? 1 : i / (hist.length - 1);
      const x = plotLeft + ratio * plotW;
      const y = plotBottom - clamp(hist[i], 0, 1) * plotH;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(plotLeft + plotW, plotBottom);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#5d918e';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    let lastX = plotLeft;
    let lastY = plotBottom;

    for (let i = 0; i < hist.length; i++) {
      const ratio = hist.length === 1 ? 1 : i / (hist.length - 1);
      const x = plotLeft + ratio * plotW;
      const y = plotBottom - clamp(hist[i], 0, 1) * plotH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      lastX = x;
      lastY = y;
    }
    ctx.stroke();

    const latestGini = hist[hist.length - 1];
    ctx.fillStyle = latestGini >= 0.6 ? PALETTE.oxideRed : PALETTE.warnAmber;
    ctx.fillRect(Math.round(lastX - 3), Math.round(lastY - 3), 6, 6);
  }

  private renderStructureRing(): void {
    const ctx = this.structureCtx;
    const size = 72;
    const cx = size / 2;
    const cy = size / 2;
    const outerR = 31;
    const innerR = 19;

    ctx.clearRect(0, 0, size, size);

    const { compliant, exploiter, outOfLoop, aliveCount } =
      this.sim.getPopulationBreakdown();
    const segments = [
      { value: compliant, color: PALETTE.passGreen },
      { value: exploiter, color: PALETTE.warnAmber },
      { value: outOfLoop, color: PALETTE.oxideRed },
    ];

    let angle = -Math.PI / 2;
    for (const seg of segments) {
      if (seg.value <= 0) continue;
      const span = (seg.value / AGENT_COUNT) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, angle, angle + span);
      ctx.arc(cx, cy, innerR, angle + span, angle, true);
      ctx.closePath();
      ctx.fillStyle = seg.color;
      ctx.fill();
      angle += span;
    }

    ctx.strokeStyle = PALETTE.bg;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = PALETTE.textMain;
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${aliveCount}`, cx, cy + 1);
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = '8px monospace';
    ctx.fillText('ALIVE', cx, cy + 10);
    ctx.textAlign = 'left';
  }

  private updateDossierDom(): void {
    if (!this.trackedAgentId) {
      this.dom.trackerEmpty.classList.remove('hidden');
      this.dom.dossierCard.classList.add('hidden');
      return;
    }

    const target = this.sim.agents.find((a) => a.id === this.trackedAgentId);
    if (!target) {
      this.trackedAgentId = null;
      return;
    }

    this.dom.trackerEmpty.classList.add('hidden');
    this.dom.dossierCard.classList.remove('hidden');

    this.dom.dosId.textContent = target.id;

    // 状态徽章
    this.dom.dosStatus.className = 'dos-badge';
    if (!target.is_alive) {
      const reasonMap: Record<string, string> = {
        meteor: '死于天降陨石',
        gallows: '死于首富断头台',
        witch_stampede: '死于圈层踩踏',
        poverty: '破产淘汰',
      };
      this.dom.dosStatus.textContent = reasonMap[target.death_cause ?? ''] ?? '已淘汰';
      this.dom.dosStatus.classList.add('dead');
    } else if (target.is_member) {
      this.dom.dosStatus.textContent = '存活 · VIP 金卡';
      this.dom.dosStatus.classList.add('vip');
    } else {
      this.dom.dosStatus.textContent = '存活 · 平民';
    }

    // 账面资产与全镇排名
    const rankInfo = this.sim.getAgentWealthRank(target.id);
    if (rankInfo) {
      const rankWarn =
        rankInfo.rank === 1 && this.sim.laws.law02_richest_exec
          ? ' [死刑锁定!]'
          : ` (第 ${rankInfo.rank} 名)`;
      this.dom.dosGold.textContent = `$${target.gold.toFixed(0)}${rankWarn}`;
      this.dom.dosGold.style.color =
        rankInfo.rank === 1 && this.sim.laws.law02_richest_exec
          ? PALETTE.oxideRed
          : PALETTE.textMain;
    } else {
      this.dom.dosGold.textContent = `$${target.gold.toFixed(0)} (已出局)`;
      this.dom.dosGold.style.color = PALETTE.textDim;
    }

    // 地下暗产
    if (target.secret_gold >= 1) {
      this.dom.dosSecret.textContent = `$${target.secret_gold.toFixed(0)} (代持:${target.white_glove_id ?? '无'})`;
      this.dom.dosSecret.style.color = '#c190e0';
    } else {
      this.dom.dosSecret.textContent = '$0 (无暗产)';
      this.dom.dosSecret.style.color = PALETTE.textDim;
    }

    // 欺诈基因定性
    const genePct = Math.round(target.lying_tendency * 100);
    const geneTag =
      genePct >= 60 ? '高危贪婪' : genePct <= 32 ? '本分老实' : '摇摆投机';
    this.dom.dosGene.textContent = `${genePct}% · ${geneTag}`;
    this.dom.dosFear.textContent = `${Math.round(target.fear * 100)}%`;
    this.dom.dosAction.textContent = target.last_action;
  }

  private updateDashboardDom(): void {
    const breakdown = this.sim.getPopulationBreakdown();
    const alive = this.sim.getAliveAgents();
    const vipRatio =
      breakdown.aliveCount > 0
        ? Math.round((breakdown.memberCount / breakdown.aliveCount) * 100)
        : 0;

    // 顶栏遥测
    this.dom.hudAlive.textContent = `${breakdown.aliveCount}/${AGENT_COUNT}`;
    this.dom.hudVip.textContent = `${breakdown.memberCount} (${vipRatio}%)`;
    this.dom.hudExecCd.textContent = this.sim.laws.law02_richest_exec
      ? `${300 - (this.sim.round % 300)}r`
      : 'OFF';
    this.dom.hudFps.textContent = `${this.currentFps}`;

    // 顶部实验观察引导横幅同步
    const isBase = this.sim.isBaselinePeace();
    this.dom.obsBanner.classList.toggle('is-baseline', isBase);
    if (isBase) {
      this.dom.obsTag.textContent = '基线对照组';
      this.dom.obsHint.textContent = SCENARIO_PRESETS.baseline.observationHint;
      this.dom.btnHeroStart.textContent = '开启 LAW-01 观察人性变化';
      this.dom.btnHeroStart.classList.remove('secondary-mode');
    } else {
      const labelMap: Record<ScenarioId, string> = {
        baseline: '基线对照组',
        tragedy: '剧本 1 · 公地悲剧',
        capital_flight: '剧本 2 · 资本外逃',
        stampede: '剧本 3 · 圈层踩踏',
        custom: '自定义复合实验',
      };
      this.dom.obsTag.textContent = labelMap[this.sim.activeScenario];
      this.dom.obsHint.textContent = this.sim.getObservationHint();
      this.dom.btnHeroStart.textContent = '回到正常基线';
      this.dom.btnHeroStart.classList.add('secondary-mode');
    }

    // 运行状态
    if (this.sim.paused) {
      this.dom.simStatusText.textContent = 'SIMULATION PAUSED [ HOLD ]';
      this.dom.simStatusText.classList.add('is-paused');
      this.dom.sysDot.classList.add('paused');
    } else {
      this.dom.simStatusText.textContent = `SIMULATION RUNNING [ ${this.sim.speedMultiplier}x SPEED ]`;
      this.dom.simStatusText.classList.remove('is-paused');
      this.dom.sysDot.classList.remove('paused');
    }

    this.dom.genCounter.textContent = String(this.sim.generation);
    this.dom.roundCounter.textContent = String(this.sim.round).padStart(4, '0');

    let sumGold = 0;
    let sumSecret = 0;
    for (const ag of alive) {
      sumGold += ag.gold;
      sumSecret += ag.secret_gold;
    }
    this.dom.wealthSummary.textContent = `GOLD $${Math.round(sumGold)} | DARK $${Math.round(sumSecret)}`;

    // 基尼读数与 Tab 徽章
    const gini = this.sim.getGini();
    this.dom.giniValue.textContent = gini.toFixed(3);
    this.dom.giniMiniBadge.textContent = gini.toFixed(2);
    this.dom.giniValue.style.color =
      gini >= 0.6 ? PALETTE.oxideRed : PALETTE.textMain;

    // 危机水位条
    const decPct = Math.round(this.sim.deception_level);
    const panicPct = Math.round(this.sim.panic_level * 100);
    this.dom.deceptionVal.textContent = `${decPct}%`;
    this.dom.deceptionFill.style.width = `${decPct}%`;
    this.dom.panicVal.textContent = `${panicPct}%`;
    this.dom.panicFill.style.width = `${panicPct}%`;

    if (this.sim.laws.law03_member_witch) {
      this.dom.panicLabel.textContent = `PANIC LEVEL (恐慌度 | VIP占比 ${vipRatio}% / 90%踩踏线)`;
    } else {
      this.dom.panicLabel.textContent = 'PANIC LEVEL (全镇平均恐慌度)';
    }

    if (isBase) {
      this.dom.meteorWarnTag.textContent = 'PEACE BASELINE';
      this.dom.meteorWarnTag.classList.remove('critical');
      this.dom.deceptionBar.classList.remove('flash-alert');
    } else if (this.sim.laws.law01_meteor && decPct >= 75) {
      this.dom.meteorWarnTag.textContent = 'METEOR ARMED';
      this.dom.meteorWarnTag.classList.add('critical');
      this.dom.deceptionBar.classList.add('flash-alert');
    } else if (this.sim.laws.law03_member_witch && vipRatio >= 75) {
      this.dom.meteorWarnTag.textContent = 'STAMPEDE RISK';
      this.dom.meteorWarnTag.classList.add('critical');
      this.dom.deceptionBar.classList.remove('flash-alert');
    } else {
      this.dom.meteorWarnTag.textContent = 'EXPERIMENT ON';
      this.dom.meteorWarnTag.classList.remove('critical');
      this.dom.deceptionBar.classList.remove('flash-alert');
    }

    // 群体结构条形统计
    const pComp = Math.round((breakdown.compliant / AGENT_COUNT) * 100);
    const pExp = Math.round((breakdown.exploiter / AGENT_COUNT) * 100);
    const pOut = Math.round((breakdown.outOfLoop / AGENT_COUNT) * 100);

    this.dom.cntCompliant.textContent = `${breakdown.compliant} (${pComp}%)`;
    this.dom.cntExploiter.textContent = `${breakdown.exploiter} (${pExp}%)`;
    this.dom.cntOut.textContent = `${breakdown.outOfLoop} (${pOut}%)`;
    this.dom.barCompliant.style.width = `${pComp}%`;
    this.dom.barExploiter.style.width = `${pExp}%`;
    this.dom.barOut.style.width = `${pOut}%`;

    // 个体迷你档案卡更新
    this.updateDossierDom();

    // 大事件播报增量追加
    const latestEntry = this.sim.logs[0];
    if (latestEntry && latestEntry.id > this.lastRenderedLogId) {
      const newEntries = [];
      for (const item of this.sim.logs) {
        if (item.id > this.lastRenderedLogId) {
          newEntries.push(item);
        } else {
          break;
        }
      }
      newEntries.reverse();

      const frag = document.createDocumentFragment();
      for (const entry of newEntries) {
        this.totalMajorEvents++;
        const row = document.createElement('div');
        row.className = 'log-line';

        const timeSpan = document.createElement('span');
        timeSpan.className = 'log-time';
        timeSpan.textContent = `[${entry.timestamp}]`;

        const msgSpan = document.createElement('span');
        msgSpan.className = `log-cat-${entry.category}`;
        msgSpan.textContent = ` ${entry.message}`;

        row.appendChild(timeSpan);
        row.appendChild(msgSpan);
        frag.appendChild(row);
      }

      this.dom.logViewport.appendChild(frag);
      while (this.dom.logViewport.childElementCount > 80) {
        this.dom.logViewport.removeChild(this.dom.logViewport.firstElementChild!);
      }

      this.lastRenderedLogId = latestEntry.id;
      this.dom.eventCountBadge.textContent = String(this.totalMajorEvents);
      if (!this.isLogHovered) {
        this.dom.logViewport.scrollTop = this.dom.logViewport.scrollHeight;
      }
    }
  }
}
