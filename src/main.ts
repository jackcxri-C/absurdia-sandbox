import './style.css';
import { Simulation } from './simulation';
import { SandboxView } from './view';

const sim = new Simulation({
  initialLaws: {
    law01_meteor: true,
    law02_richest_exec: true,
    law03_member_witch: false,
  },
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
