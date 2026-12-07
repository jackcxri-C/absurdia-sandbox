import './style.css';
import { Simulation } from './simulation';
import { SandboxView } from './view';

// 默认以「无荒诞法令正常小镇」基线开局，让用户先看清正常互惠秩序，再亲手开启实验剧本
const sim = new Simulation({
  initialScenario: 'baseline',
});

const view = new SandboxView(sim);

let lastTime = performance.now();

function mainLoop(now: number): void {
  const dtSeconds = Math.max(0, (now - lastTime) / 1000);
  lastTime = now;

  sim.tickFrame(dtSeconds);
  view.render(dtSeconds);

  requestAnimationFrame(mainLoop);
}

requestAnimationFrame(mainLoop);
