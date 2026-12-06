import {
  AGENT_COUNT,
  ANCIENT_TREES,
  Agent,
  LANDMARKS,
  Landmark,
  LawState,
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
  private lastRenderedLogId = 0;
  private isLogHovered = false;
  private frameCounter = 0;
  private fpsTimer = 0;
  private currentFps = 60;
  private animClock = 0;

  // 缓存高频 DOM 引用
  private dom: {
    sysDot: HTMLElement;
    hudAlive: HTMLElement;
    hudVip: HTMLElement;
    hudExecCd: HTMLElement;
    hudFps: HTMLElement;
    inspector: HTMLElement;
    simStatusText: HTMLElement;
    genCounter: HTMLElement;
    roundCounter: HTMLElement;
    totalGold: HTMLElement;
    darkGold: HTMLElement;
    giniValue: HTMLElement;
    meteorWarnTag: HTMLElement;
    deceptionVal: HTMLElement;
    deceptionFill: HTMLElement;
    deceptionBar: HTMLElement;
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
    chkLaw01: HTMLInputElement;
    chkLaw02: HTMLInputElement;
    chkLaw03: HTMLInputElement;
    speedBtns: NodeListOf<HTMLButtonElement>;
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
      inspector: document.getElementById('agent-inspector')!,
      simStatusText: document.getElementById('sim-status-text')!,
      genCounter: document.getElementById('gen-counter')!,
      roundCounter: document.getElementById('round-counter')!,
      totalGold: document.getElementById('total-gold')!,
      darkGold: document.getElementById('dark-gold')!,
      giniValue: document.getElementById('gini-value')!,
      meteorWarnTag: document.getElementById('meteor-warn-tag')!,
      deceptionVal: document.getElementById('deception-val')!,
      deceptionFill: document.getElementById('deception-fill')!,
      deceptionBar: document.getElementById('deception-bar')!,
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
      chkLaw01: document.getElementById('chk-law01') as HTMLInputElement,
      chkLaw02: document.getElementById('chk-law02') as HTMLInputElement,
      chkLaw03: document.getElementById('chk-law03') as HTMLInputElement,
      speedBtns: document.querySelectorAll<HTMLButtonElement>('.ctrl-chip'),
    };

    this.bindEvents();
    this.handleResize();
    window.addEventListener('resize', () => this.handleResize());
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => this.handleResize());
      ro.observe(this.sandboxCanvas.parentElement!);
      ro.observe(this.giniCanvas.parentElement!);
    }
  }

  private bindEvents(): void {
    // 速度切换按钮
    this.dom.speedBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const spd = Number(btn.dataset.speed ?? '10');
        if (spd === 0) {
          this.sim.paused = true;
        } else {
          this.sim.paused = false;
          this.sim.speedMultiplier = spd;
        }
        this.dom.speedBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    // 三套畸形法令勾选框
    const bindLawToggle = (el: HTMLInputElement, key: keyof LawState) => {
      el.addEventListener('change', () => {
        this.sim.toggleLaw(key, el.checked);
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
      this.sim.reset();
      this.dom.logViewport.innerHTML = '';
      this.lastRenderedLogId = 0;
    });

    // 日志悬停暂停自动向上滚屏
    this.dom.logViewport.addEventListener('mouseenter', () => {
      this.isLogHovered = true;
      this.dom.logScrollHint.textContent = 'HOLD-VIEW';
    });
    this.dom.logViewport.addEventListener('mouseleave', () => {
      this.isLogHovered = false;
      this.dom.logScrollHint.textContent = 'AUTO-SCROLL';
      this.dom.logViewport.scrollTop = this.dom.logViewport.scrollHeight;
    });

    // 沙盒光标探测受试体
    this.sandboxCanvas.addEventListener('mousemove', (ev) => {
      const rect = this.sandboxCanvas.getBoundingClientRect();
      const sx = ev.clientX - rect.left;
      const sy = ev.clientY - rect.top;
      const wx = (sx - this.transform.offsetX) / this.transform.scale;
      const wy = (sy - this.transform.offsetY) / this.transform.scale;

      let closest: Agent | null = null;
      let minDist = 24;
      for (const ag of this.sim.agents) {
        const d = Math.hypot(ag.x - wx, ag.y - wy);
        if (d < minDist) {
          minDist = d;
          closest = ag;
        }
      }
      this.hoveredAgentId = closest ? closest.id : null;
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
    const padY = 26;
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

    // 2. 基尼曲线 Canvas
    const giniRect = this.giniCanvas.parentElement!.getBoundingClientRect();
    const gw = Math.max(120, Math.floor(giniRect.width));
    const gh = Math.max(48, Math.floor(giniRect.height));
    this.giniCssW = gw;
    this.giniCssH = gh;
    this.giniCanvas.width = Math.floor(gw * dpr);
    this.giniCanvas.height = Math.floor(gh * dpr);
    this.giniCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 3. 群体分布圆环 Canvas
    const stSize = 78;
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
    this.renderGiniChart();
    this.renderStructureRing();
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

    // 1. 工程网格与战术扇区 (A-1 ~ F-5)
    this.drawEngineeringGrid(ctx, offsetX, offsetY, scale);

    // 2. 2.5D 等距菱形广场与石板通道
    this.drawIsometricPlazaAndRoads(ctx);

    // 3. 陨石坑遗迹
    this.drawCraters(ctx, scale);

    // 4. 古树与建筑按 Y 轴景深排序以呈现正宗 2.5D 遮挡感
    this.drawAncientTrees(ctx, scale, 'upper');
    this.drawLandmarkLodgeGate(ctx, LANDMARKS.lodge, scale);
    this.drawLandmarkGallows(ctx, LANDMARKS.gallows, scale);
    this.drawLandmarkExchange(ctx, LANDMARKS.exchange, scale);
    this.drawLandmarkShelter(ctx, LANDMARKS.shelter, scale);
    this.drawAncientTrees(ctx, scale, 'lower');

    // 5. 死亡废墟/墓碑
    this.drawFallenRemains(ctx, scale);

    // 6. 瞬时互动连线（欺诈红 / 诚实绿 / 暗产紫 / 猎巫琥珀）
    this.drawTradeLinks(ctx);

    // 7. 40 个存活受试体小人 + 悬浮 ID + 气泡弹幕
    this.drawAliveAgents(ctx, scale);

    // 8. 陨石预警锁定圈 & 像素爆炸特效
    this.drawMeteorWarningAndExplosions(ctx, scale);

    // 9. 全员通胀琥珀脉冲边框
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

    // 细密像素子网格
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

    // 6x5 战术主扇区网格 (A-1 ~ F-5)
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

    // 扇区水印编号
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

    // 沙盒外围工程框线
    ctx.strokeStyle = PALETTE.coldCyan;
    ctx.strokeRect(Math.floor(ox) + 0.5, Math.floor(oy) + 0.5, Math.floor(w), Math.floor(h));
  }

  private drawIsometricPlazaAndRoads(ctx: CanvasRenderingContext2D): void {
    const center = this.toScreen(500, 325);
    const lodge = this.toScreen(LANDMARKS.lodge.x, LANDMARKS.lodge.y + 28);
    const gallows = this.toScreen(LANDMARKS.gallows.x + 25, LANDMARKS.gallows.y + 18);
    const exchange = this.toScreen(LANDMARKS.exchange.x - 25, LANDMARKS.exchange.y + 18);
    const shelter = this.toScreen(LANDMARKS.shelter.x, LANDMARKS.shelter.y - 22);

    // 连接四大建筑的像素石板路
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

    // 道路虚线工程中轴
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

    // 中央 2.5D 等距菱形议事广场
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

    // 内圈等距地砖纹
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

      // 外圈焦黑像素阶梯框
      ctx.fillStyle = '#181416';
      ctx.fillRect(p.x - rx, p.y - ry, rx * 2, ry * 2);
      ctx.strokeStyle = '#472522';
      ctx.lineWidth = 1;
      ctx.strokeRect(p.x - rx + 0.5, p.y - ry + 0.5, rx * 2 - 1, ry * 2 - 1);

      // 内核深坑与氧化红余烬像素点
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

      // 2.5D 像素树影
      ctx.fillStyle = '#0b0d10';
      ctx.fillRect(p.x - u * 2, p.y + u, u * 5, u * 2);

      // 像素树干
      ctx.fillStyle = '#2d2622';
      ctx.fillRect(p.x - u, p.y - u * 2, u * 2, u * 4);

      // 分层青灰像素古树冠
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
    // 标准 2.5D 等距立方体绘制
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

    // 左侧面
    ctx.beginPath();
    ctx.moveTo(cx - w, cy - h);
    ctx.lineTo(cx, cy - h + d);
    ctx.lineTo(cx, cy + d);
    ctx.lineTo(cx - w, cy);
    ctx.closePath();
    ctx.fillStyle = leftColor;
    ctx.fill();
    ctx.stroke();

    // 右侧面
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

    // 等距基座与双门塔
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
    // 左塔柱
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
    // 右塔柱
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
    // 门楣横梁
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

    // 门心重生信标灯
    ctx.fillStyle = PALETTE.passGreen;
    ctx.fillRect(p.x - 4, p.y - Math.round(31 * s), 8, 3);

    this.drawBuildingLabel(
      ctx,
      p.x,
      p.y - Math.round(64 * s),
      'LODGE GATE // 大宅门',
      `GEN-${this.sim.generation} SPAWN GATE`,
      PALETTE.coldCyan
    );
  }

  private drawLandmarkGallows(
    ctx: CanvasRenderingContext2D,
    lm: Landmark,
    scale: number
  ): void {
    const p = this.toScreen(lm.x, lm.y);
    const s = Math.max(0.7, scale);
    const anim = this.sim.gallowsAnim;

    // 处决光晕扩散特效
    if (anim) {
      const progress = anim.timer / anim.maxTimer;
      const haloR = Math.round((34 + progress * 48) * s);
      ctx.strokeStyle = PALETTE.oxideRed;
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x - haloR, p.y - haloR, haloR * 2, haloR * 1.4);
    }

    // 处决高台基座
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

    // 断头台双立柱与顶梁
    const postH = Math.round(42 * s);
    const halfSpan = Math.round(12 * s);
    ctx.fillStyle = '#4e2d28';
    ctx.fillRect(p.x - halfSpan - 3, p.y - postH, 4, postH);
    ctx.fillRect(p.x + halfSpan - 1, p.y - postH, 4, postH);
    ctx.fillRect(p.x - halfSpan - 5, p.y - postH - 4, halfSpan * 2 + 10, 5);

    // 斜刃铡刀动画：平时高悬顶部，处决瞬间急速斩落至底槽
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

    const cd = this.sim.laws.law02_richest_exec
      ? `EXEC IN ${300 - (this.sim.round % 300)}r`
      : 'LAW-02 OFF';
    const subText = anim ? `EXECUTED: ${anim.victimId}` : cd;

    this.drawBuildingLabel(
      ctx,
      p.x,
      p.y - Math.round(72 * s),
      'THE GALLOWS // 断头台',
      subText,
      PALETTE.oxideRed
    );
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

    // 二层金库顶阁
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

    const sub = active ? `LIFE MARKET [${this.sim.lifeExchangeTicks}r]` : 'GOLD & LIFE DESK';
    this.drawBuildingLabel(
      ctx,
      p.x,
      p.y - Math.round(66 * s),
      'EXCHANGE // 交易所',
      sub,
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

    // 防爆装甲门框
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

    this.drawBuildingLabel(
      ctx,
      p.x,
      p.y + Math.round(26 * s),
      'SHELTER // 避难所',
      alertOn ? 'BUNKER ALERT OPEN' : 'FALLOUT BUNKER',
      PALETTE.passGreen
    );
  }

  private drawFallenRemains(ctx: CanvasRenderingContext2D, scale: number): void {
    const u = Math.max(2, Math.round(3 * scale));
    for (const ag of this.sim.agents) {
      if (ag.is_alive) continue;
      const p = this.toScreen(ag.x, ag.y);

      // 像素十字墓碑与残骸底座
      ctx.fillStyle = '#252a32';
      ctx.fillRect(p.x - u * 2, p.y + u, u * 4, u);
      ctx.fillStyle = ag.death_cause === 'meteor' ? PALETTE.oxideRed : '#56616d';
      ctx.fillRect(p.x - Math.ceil(u * 0.5), p.y - u * 2, u, u * 3);
      ctx.fillRect(p.x - u - 1, p.y - u, u * 2 + 2, u);
    }
  }

  private drawTradeLinks(ctx: CanvasRenderingContext2D): void {
    for (const link of this.sim.links) {
      const p1 = this.toScreen(link.x1, link.y1);
      const p2 = this.toScreen(link.x2, link.y2);

      ctx.save();
      if (link.kind === 'deception') {
        ctx.strokeStyle = PALETTE.oxideRed;
        ctx.lineWidth = 1.8;
      } else if (link.kind === 'honest') {
        ctx.strokeStyle = PALETTE.passGreen;
        ctx.lineWidth = 1.2;
      } else if (link.kind === 'secret') {
        ctx.strokeStyle = PALETTE.secretPurple;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
      } else {
        ctx.strokeStyle = PALETTE.warnAmber;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([2, 2]);
      }

      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      if (link.label) {
        const mx = Math.round((p1.x + p2.x) * 0.5);
        const my = Math.round((p1.y + p2.y) * 0.5) - 6;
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
        ctx.textAlign = 'left';
      }
      ctx.restore();
    }
  }

  private drawAliveAgents(ctx: CanvasRenderingContext2D, scale: number): void {
    const alive = [...this.sim.getAliveAgents()].sort((a, b) => a.y - b.y);

    // 找出当前账面首富以加注高危准星
    let richestId: string | null = null;
    let maxGold = -Infinity;
    for (const ag of alive) {
      if (ag.gold > maxGold) {
        maxGold = ag.gold;
        richestId = ag.id;
      }
    }

    const r = Math.max(4, Math.round(5 * scale));

    for (const ag of alive) {
      const p = this.toScreen(ag.x, ag.y);
      const isHovered = ag.id === this.hoveredAgentId;
      const isRichest = ag.id === richestId && this.sim.laws.law02_richest_exec;

      // 地下暗产持有者脚下紫色隐秘脉冲框
      if (ag.secret_gold >= 5) {
        ctx.strokeStyle = PALETTE.secretPurple;
        ctx.lineWidth = 1;
        ctx.strokeRect(p.x - r - 3, p.y - r - 3, (r + 3) * 2, (r + 3) * 2);
      }

      // 首富死刑锁定框
      if (isRichest) {
        ctx.strokeStyle = PALETTE.oxideRed;
        ctx.lineWidth = 1;
        ctx.strokeRect(p.x - r - 5, p.y - r - 5, (r + 5) * 2, (r + 5) * 2);
      }

      // 小人色彩：高欺诈/刚行骗为氧化红，守规者为通行绿，中间态为青灰
      let bodyColor = PALETTE.coldCyan;
      if (ag.recent_lied > 1 || ag.lying_tendency >= 0.58) {
        bodyColor = PALETTE.oxideRed;
      } else if (ag.lying_tendency <= 0.38) {
        bodyColor = PALETTE.passGreen;
      }

      // 像素小人躯干与发光信号点
      ctx.fillStyle = '#0a0c0f';
      ctx.fillRect(p.x - r - 1, p.y - r - 1, r * 2 + 2, r * 2 + 2);
      ctx.fillStyle = bodyColor;
      ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);

      // 中心高亮像素核
      ctx.fillStyle = '#e7edf3';
      ctx.fillRect(p.x - 1, p.y - 1, 2, 2);

      // 金卡会员琥珀皇冠外环
      if (ag.is_member) {
        ctx.fillStyle = PALETTE.warnAmber;
        ctx.fillRect(p.x - r, p.y - r - 4, r * 2, 3);
      }

      // 悬停准星放大框
      if (isHovered) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(p.x - r - 6, p.y - r - 6, (r + 6) * 2, (r + 6) * 2);
      }

      // 悬浮微缩 ID 标 (如 hell_012)
      ctx.font = '9px monospace';
      ctx.fillStyle = isHovered ? '#ffffff' : '#9aa6b2';
      ctx.textAlign = 'center';
      ctx.fillText(ag.id, p.x, p.y - r - 6);

      // 气泡弹幕（“千万别当最富的”、“抢会员保命”、“Lying!” 等）
      if (ag.bubble_text && ag.bubble_ttl > 0) {
        this.drawAgentBubble(ctx, p.x, p.y - r - 18, ag.bubble_text);
      }
      ctx.textAlign = 'left';
    }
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
    // 1. 红色告警圆圈 `[ 预警：陨石即将坠落 ]`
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

      // 十字锁定靶标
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

    // 2. 天降陨石弹道与像素爆炸动画
    for (const exp of this.sim.explosions) {
      const p = this.toScreen(exp.x, exp.y);
      const progress = exp.timer / exp.maxTimer;

      ctx.save();
      // 前 0.2s 陨石火球高速斜劈入地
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

      // 冲击波同心圆与像素破片飞溅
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

  // ==================== 右侧监控仪表盘图表与数据更新 ====================

  private renderGiniChart(): void {
    const ctx = this.giniCtx;
    const w = this.giniCssW;
    const h = this.giniCssH;
    if (w <= 0 || h <= 0) return;

    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, w, h);

    // 0.25 / 0.50 / 0.75 参考水平刻度虚线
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

    // 0.60 社会撕裂警戒线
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

    // 折线下方纯色低透工程块填充（无渐变）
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

    // 最新数据点靶心
    const latestGini = hist[hist.length - 1];
    ctx.fillStyle = latestGini >= 0.6 ? PALETTE.oxideRed : PALETTE.warnAmber;
    ctx.fillRect(Math.round(lastX - 3), Math.round(lastY - 3), 6, 6);
  }

  private renderStructureRing(): void {
    const ctx = this.structureCtx;
    const size = 78;
    const cx = size / 2;
    const cy = size / 2;
    const outerR = 34;
    const innerR = 21;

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
    ctx.fillText('ALIVE', cx, cy + 11);
    ctx.textAlign = 'left';
  }

  private updateDashboardDom(): void {
    const breakdown = this.sim.getPopulationBreakdown();
    const alive = this.sim.getAliveAgents();

    // 顶栏与主状态
    this.dom.hudAlive.textContent = `${breakdown.aliveCount}/${AGENT_COUNT}`;
    this.dom.hudVip.textContent = `${breakdown.memberCount}`;
    this.dom.hudExecCd.textContent = this.sim.laws.law02_richest_exec
      ? `${300 - (this.sim.round % 300)}r`
      : 'OFF';
    this.dom.hudFps.textContent = `${this.currentFps}`;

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
    this.dom.roundCounter.textContent = String(this.sim.round).padStart(5, '0');

    let sumGold = 0;
    let sumSecret = 0;
    for (const ag of alive) {
      sumGold += ag.gold;
      sumSecret += ag.secret_gold;
    }
    this.dom.totalGold.textContent = `$${Math.round(sumGold)}`;
    this.dom.darkGold.textContent = `$${Math.round(sumSecret)}`;

    // 基尼读数
    const gini = this.sim.getGini();
    this.dom.giniValue.textContent = gini.toFixed(3);
    this.dom.giniValue.style.color =
      gini >= 0.6 ? PALETTE.oxideRed : PALETTE.textMain;

    // 危机水位
    const decPct = Math.round(this.sim.deception_level);
    const panicPct = Math.round(this.sim.panic_level * 100);
    this.dom.deceptionVal.textContent = `${decPct}%`;
    this.dom.deceptionFill.style.width = `${decPct}%`;
    this.dom.panicVal.textContent = `${panicPct}%`;
    this.dom.panicFill.style.width = `${panicPct}%`;

    if (this.sim.laws.law01_meteor && decPct >= 75) {
      this.dom.meteorWarnTag.textContent = 'METEOR ARMED';
      this.dom.meteorWarnTag.classList.add('critical');
      this.dom.deceptionBar.classList.add('flash-alert');
    } else {
      this.dom.meteorWarnTag.textContent = 'NOMINAL';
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

    // 悬停受试体探针
    if (this.hoveredAgentId) {
      const target = this.sim.agents.find((a) => a.id === this.hoveredAgentId);
      if (target) {
        const stateStr = target.is_alive
          ? target.is_member
            ? 'ALIVE [VIP 金卡]'
            : 'ALIVE [平民]'
          : `DEAD [${target.death_cause ?? 'out'}]`;
        this.dom.inspector.textContent = `${target.id} | ${stateStr} | GOLD: $${target.gold.toFixed(0)} | SECRET: $${target.secret_gold.toFixed(0)} | LYING_GENE: ${target.lying_tendency.toFixed(2)} | FEAR: ${(target.fear * 100).toFixed(0)}% | GLOVE: ${target.white_glove_id ?? 'NONE'}`;
      }
    } else {
      this.dom.inspector.textContent =
        '[ 移动光标至任意受试体小人查看隐藏基因 lying_tendency、地下暗产与白手套代持关系 ]';
    }

    // 增量追加滚动日志（向上推滚屏）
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
        const row = document.createElement('div');
        row.className = 'log-line';

        const timeSpan = document.createElement('span');
        timeSpan.className = 'log-time';
        timeSpan.textContent = `${entry.timestamp} -`;

        const msgSpan = document.createElement('span');
        msgSpan.className = `log-cat-${entry.category}`;
        msgSpan.textContent = ` ${entry.message}`;

        row.appendChild(timeSpan);
        row.appendChild(msgSpan);
        frag.appendChild(row);
      }

      this.dom.logViewport.appendChild(frag);
      while (this.dom.logViewport.childElementCount > 140) {
        this.dom.logViewport.removeChild(this.dom.logViewport.firstElementChild!);
      }

      this.lastRenderedLogId = latestEntry.id;
      if (!this.isLogHovered) {
        this.dom.logViewport.scrollTop = this.dom.logViewport.scrollHeight;
      }
    }
  }
}
