import { describe, expect, it } from 'vitest';
import { AGENT_COUNT, Simulation, calculateGini } from '../src/simulation';

function createSeededRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('ABSURDIA Core Simulation Engine', () => {
  it('initializes 40 agents (hell_001 to hell_040) with valid initial attributes', () => {
    const sim = new Simulation({ rng: createSeededRng(101) });
    expect(sim.agents).toHaveLength(AGENT_COUNT);
    expect(sim.agents[0].id).toBe('hell_001');
    expect(sim.agents[39].id).toBe('hell_040');

    for (const agent of sim.agents) {
      expect(agent.gold).toBe(100);
      expect(agent.secret_gold).toBe(0);
      expect(agent.is_alive).toBe(true);
      expect(agent.is_member).toBe(false);
      expect(agent.lying_tendency).toBeGreaterThanOrEqual(0);
      expect(agent.lying_tendency).toBeLessThanOrEqual(1);
    }
    expect(sim.getGini()).toBe(0);
  });

  describe('Gini Coefficient Calculation', () => {
    it('returns 0 for perfectly equal distributions and edge cases', () => {
      expect(calculateGini([100, 100, 100, 100])).toBe(0);
      expect(calculateGini([0, 0, 0])).toBe(0);
      expect(calculateGini([250])).toBe(0);
      expect(calculateGini([])).toBe(0);
    });

    it('matches exact analytical Gini value for [10, 20, 30, 40] -> 0.25', () => {
      expect(calculateGini([40, 10, 30, 20])).toBeCloseTo(0.25, 6);
    });

    it('approaches 1.0 under extreme monopoly and clamps negative debts safely', () => {
      expect(calculateGini([0, 0, 0, 1000])).toBeCloseTo(0.75, 6);

      const extreme = new Array(100).fill(0);
      extreme[99] = 1_000_000;
      expect(calculateGini(extreme)).toBeCloseTo(0.99, 6);

      const withDebt = calculateGini([-50, 0, 100, 100]);
      expect(withDebt).toBeGreaterThanOrEqual(0);
      expect(withDebt).toBeLessThanOrEqual(1);
    });
  });

  describe('Law 02: Richest Execution & Secret Gold / White-Glove Betrayal', () => {
    it('executes the richest on-book agent and distributes confiscated gold to poorer survivors', () => {
      const sim = new Simulation({
        rng: createSeededRng(7),
        initialLaws: { law01_meteor: false, law02_richest_exec: true, law03_member_witch: false },
      });

      // 构造明确账面贫富差距：hell_001 拥有 490 金币为首富，其余 39 人各 100 金币
      sim.agents[0].gold = 490;
      for (let i = 1; i < sim.agents.length; i++) {
        sim.agents[i].gold = 100;
      }

      const victim = sim.executeRichest();
      expect(victim?.id).toBe('hell_001');
      expect(sim.agents[0].is_alive).toBe(false);
      expect(sim.agents[0].gold).toBe(0);

      // 490 金币平分给其余 39 名穷人
      const totalAfter = sim.getAliveAgents().reduce((sum, a) => sum + a.gold, 0);
      expect(totalAfter).toBeCloseTo(39 * 100 + 490, 0);
      expect(sim.agents[1].gold).toBeCloseTo(100 + 490 / 39, 1);
    });

    it('applies 5% per-round decay to secret_gold and triggers white-glove embezzlement at 1% probability', () => {
      // 1) 测试未卷款时（rng = 0.50 >= 0.01）严格扣除 5% 暗产损耗
      const simDecay = new Simulation({ rng: () => 0.5 });
      const rich = simDecay.agents[0];
      const glove = simDecay.agents[39];
      rich.secret_gold = 200;
      rich.white_glove_id = glove.id;
      glove.gold = 60;

      const resNoBetray = simDecay.decayAndBetraySecretGold();
      expect(resNoBetray.betrayedOwners).toHaveLength(0);
      expect(rich.secret_gold).toBeCloseTo(190, 4);
      expect(glove.gold).toBe(60);

      // 2) 测试触发 1% 卷款跑路时（rng = 0.005 < 0.01），暗产清零并流入白手套账面
      simDecay.setRng(() => 0.005);
      const resBetray = simDecay.decayAndBetraySecretGold();
      expect(resBetray.betrayedOwners).toContain(rich.id);
      expect(rich.secret_gold).toBe(0);
      expect(rich.white_glove_id).toBeNull();
      // 190 经本轮 5% 损耗后为 180.5，全额被白手套卷走：60 + 180.5 = 240.5
      expect(glove.gold).toBeCloseTo(240.5, 2);

      // 3) 大样本统计检验 1% 卷款触发概率
      const rng = createSeededRng(2026);
      const simProb = new Simulation({ rng });
      let betrayCount = 0;
      const trials = 5000;
      for (let t = 0; t < trials; t++) {
        simProb.agents[0].secret_gold = 100;
        simProb.agents[0].white_glove_id = 'hell_002';
        const out = simProb.decayAndBetraySecretGold();
        if (out.betrayedOwners.length > 0) {
          betrayCount++;
        }
      }
      const empiricalRate = betrayCount / trials;
      expect(empiricalRate).toBeGreaterThan(0.005);
      expect(empiricalRate).toBeLessThan(0.016);
    });
  });

  describe('Law 01: Deception Tax & Meteor Strike Trigger', () => {
    it('accumulates +1% deception_level on fraud (+25/-15 gold) and triggers meteor killing 1~3 agents at 100%', () => {
      const sim = new Simulation({
        rng: () => 0.2,
        initialLaws: { law01_meteor: true, law02_richest_exec: false, law03_member_witch: false },
      });

      const liar = sim.agents[0];
      const honest = sim.agents[1];
      liar.lying_tendency = 1.0;   // 必触发欺诈
      honest.lying_tendency = 0.0; // 不欺诈

      const outcome = sim.performTrade(liar, honest);
      expect(outcome).toBe('deception');
      expect(liar.gold).toBe(125);
      expect(honest.gold).toBe(85);
      expect(sim.deception_level).toBe(1);

      // 将谎言水位推至 99%，让全员倾向欺诈后推进一回合跨过 100% 阈值
      sim.deception_level = 99;
      for (const ag of sim.agents) {
        ag.lying_tendency = 1.0;
      }
      sim.setRng(createSeededRng(999));
      sim.stepRound();

      expect(sim.deception_level).toBe(0);
      const deadAfterStrike = sim.agents.filter((a) => !a.is_alive && a.death_cause === 'meteor');
      expect(deadAfterStrike.length).toBeGreaterThanOrEqual(1);
      expect(deadAfterStrike.length).toBeLessThanOrEqual(3);

      // 验证不同随机分支下陨石击杀人数均严格落在 [1, 3] 区间
      const observedKills = new Set<number>();
      for (let seed = 1; seed <= 30; seed++) {
        const subSim = new Simulation({ rng: createSeededRng(seed * 17) });
        const victims = subSim.triggerMeteorStrike();
        expect(victims.length).toBeGreaterThanOrEqual(1);
        expect(victims.length).toBeLessThanOrEqual(3);
        expect(subSim.deception_level).toBe(0);
        observedKills.add(victims.length);
      }
      expect(observedKills.has(1)).toBe(true);
      expect(observedKills.has(2)).toBe(true);
      expect(observedKills.has(3)).toBe(true);
    });
  });

  describe('Evolution & Law 03 Witch Hunt', () => {
    it('eliminates bankrupt agents (gold <= 0) at 200 rounds and spawns offspring inheriting 90% lying_tendency + 10% mutation', () => {
      const sim = new Simulation({ rng: () => 0.5 });
      sim.agents[0].gold = 800;
      sim.agents[0].lying_tendency = 0.8;

      sim.agents[1].gold = 0;
      sim.agents[2].gold = -10;

      const res = sim.evolveGeneration();
      expect(res.eliminated).toBe(2);
      expect(res.reborn).toBe(2);
      expect(res.topParentId).toBe('hell_001');

      // 0.8 * 0.9 + 0.5 * 0.1 = 0.72 + 0.05 = 0.77
      expect(sim.agents[1].is_alive).toBe(true);
      expect(sim.agents[1].gold).toBe(100);
      expect(sim.agents[1].lying_tendency).toBeCloseTo(0.77, 3);
    });

    it('supports Law 03 $120 VIP membership reporting (50% loot) and >=90% stampede collapse', () => {
      const sim = new Simulation({
        rng: () => 0.1,
        initialLaws: { law01_meteor: false, law02_richest_exec: false, law03_member_witch: true },
      });

      // 先让 4 名富人买会员，其余保持低资产平民（100 金币 < 120 不买会员）
      for (let i = 0; i < 4; i++) {
        sim.agents[i].gold = 200;
      }
      sim.processMembershipAndWitchHunt(true);

      const members = sim.getAliveAgents().filter((a) => a.is_member);
      expect(members.length).toBe(4);
      // 至少有平民被举报扣除 50% 资产（从 100 降为 50）
      const huntedCivilians = sim.getAliveAgents().filter((a) => !a.is_member && a.gold === 50);
      expect(huntedCivilians.length).toBeGreaterThan(0);

      // 当 >= 90% 小人均为金卡会员且现金耗尽时，猎巫日触发续费踩踏出局
      for (let i = 0; i < 38; i++) {
        sim.agents[i].is_member = true;
        sim.agents[i].gold = 60;
      }
      sim.processMembershipAndWitchHunt(true);
      const stampedeDead = sim.agents.filter((a) => !a.is_alive && a.death_cause === 'witch_stampede');
      expect(stampedeDead.length).toBeGreaterThan(20);
    });

    it('sustains well under 16.6ms per frame budget for 60fps simulation updates', () => {
      const sim = new Simulation({
        rng: createSeededRng(888),
        initialLaws: { law01_meteor: true, law02_richest_exec: true, law03_member_witch: true },
      });
      sim.speedMultiplier = 10;

      const t0 = performance.now();
      for (let f = 0; f < 600; f++) {
        sim.tickFrame(1 / 60);
      }
      const avgFrameMs = (performance.now() - t0) / 600;
      expect(avgFrameMs).toBeLessThan(2); // 远低于 16.67ms (60fps 预算)
    });

    it('starts cleanly in peaceful baseline and filters routine trade noise from major event logs', () => {
      const sim = new Simulation({ rng: createSeededRng(123), initialScenario: 'baseline' });
      expect(sim.isBaselinePeace()).toBe(true);
      expect(sim.logs).toHaveLength(1);

      // 基线运行 30 回合：全员互惠增收，不产生琐碎刷屏日志
      for (let r = 0; r < 30; r++) {
        sim.stepRound();
      }
      expect(sim.logs).toHaveLength(1);
      expect(sim.deception_level).toBe(0);

      // 一键切入剧本 1 · 公地悲剧
      sim.applyScenario('tragedy');
      expect(sim.laws.law01_meteor).toBe(true);
      expect(sim.laws.law02_richest_exec).toBe(false);
      expect(sim.laws.law03_member_witch).toBe(false);

      const initialEventCount = sim.logs.length;
      sim.performTrade(sim.agents[0], sim.agents[1]);
      // 日常单次交易不刷屏大事件播报，但个体 last_action 实时记录
      expect(sim.logs.length).toBe(initialEventCount);
      expect(sim.agents[0].last_action.length).toBeGreaterThan(0);
    });

    it('keeps VIP percentage consistent between HUD breakdown and milestone logs even when VIPs spend down to $0', () => {
      const sim = new Simulation({
        rng: () => 0.1,
        initialLaws: { law01_meteor: false, law02_richest_exec: false, law03_member_witch: true },
      });

      // 模拟 30 名受试体刚好有 $120，买完金卡后账面 gold 归 0，但仍存活且为 VIP
      for (let i = 0; i < 30; i++) {
        sim.agents[i].gold = 120;
      }
      for (let i = 30; i < 40; i++) {
        sim.agents[i].gold = 20;
      }

      sim.stepRound();
      const bd = sim.getPopulationBreakdown();
      const aliveVipCount = sim.getAliveAgents().filter((a) => a.is_member).length;
      expect(bd.aliveCount).toBe(40);
      expect(bd.memberCount).toBe(aliveVipCount);

      const expectedPct = Math.round((bd.memberCount / bd.aliveCount) * 100);
      const vipLog = sim.logs.find((l) => l.message.includes('[会员狂潮]'));
      expect(vipLog?.message).toContain(`${expectedPct}%`);
    });
  });
});
