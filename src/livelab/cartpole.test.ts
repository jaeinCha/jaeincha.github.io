// Checks that the cart-pole demo runs the same policy and physics as the
// Python code in the robot-learning submodule. Run with: npm run test:livelab
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { act, type MlpPolicy } from './mlp-policy.ts';
import { CartPoleSim, type MujocoModule, type State } from './cartpole-sim.ts';

const dir = join(process.cwd(), 'learning');
const available = existsSync(join(dir, 'assets', 'cartpole.xml'));
const skip = available ? false : 'learning/ submodule not checked out';

// Every results/<variant>/seed<n>/policy.json.
const policies: [string, MlpPolicy][] = available
  ? readdirSync(join(dir, 'results'), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .flatMap((d) =>
        readdirSync(join(dir, 'results', d.name))
          .filter((seed) => existsSync(join(dir, 'results', d.name, seed, 'policy.json')))
          .map((seed): [string, MlpPolicy] => [
            `${d.name}/${seed}`,
            JSON.parse(readFileSync(join(dir, 'results', d.name, seed, 'policy.json'), 'utf8')),
          ]),
      )
  : [];

test('trained policies are available', { skip }, () => {
  assert.ok(policies.length > 0);
});

for (const [name, policy] of policies) {
  test(`${name} policy: TypeScript matches Python on its sample observations`, () => {
    for (const check of policy.checks) {
      const a = act(policy, check.obs);
      a.forEach((v, i) => assert.ok(Math.abs(v - check.action[i]) < 1e-9, `${v} vs ${check.action[i]}`));
    }
  });
}

test('browser physics and policy replay the Python rollout exactly', { skip }, async () => {
  const golden = JSON.parse(readFileSync(join(dir, 'assets', 'golden_rollout.json'), 'utf8'));
  const policy = JSON.parse(readFileSync(join(dir, golden.policy), 'utf8')) as MlpPolicy;
  const { default: loadMujoco } = await import('@mujoco/mujoco');
  const mj = (await loadMujoco()) as unknown as MujocoModule;
  const sim = new CartPoleSim(mj, readFileSync(join(dir, 'assets', 'cartpole.xml'), 'utf8'));
  sim.reset(golden.start as State);
  let maxObsErr = 0;
  for (const step of golden.steps as { obs: number[]; action: number[] }[]) {
    const obs = sim.observe();
    obs.forEach((v, i) => (maxObsErr = Math.max(maxObsErr, Math.abs(v - step.obs[i]))));
    const a = act(policy, obs);
    assert.ok(Math.abs(a[0] - step.action[0]) < 1e-6, `action ${a[0]} vs ${step.action[0]}`);
    sim.controlStep(a[0] * policy.action_scale);
  }
  sim.dispose();
  assert.ok(maxObsErr < 1e-6, `observations drifted by ${maxObsErr}`);
});
