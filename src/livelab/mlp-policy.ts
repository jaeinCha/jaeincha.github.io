/**
 * Runs a policy exported by robot-learning (format "robot-learning/mlp-policy@1").
 * A direct port of robot_learning/ppo/policy_io.py:
 *
 *   x = clip((obs - obs_mean) / obs_std, -obs_clip, obs_clip)
 *   for each layer: x = x @ weight + bias, then tanh on all but the last
 *   action = clip(x, -1, 1)
 *
 * Kept free of imports so the tests can run with plain Node.
 */

export interface MlpPolicy {
  format: 'robot-learning/mlp-policy@1';
  obs_mean: number[];
  obs_std: number[];
  obs_clip: number;
  layers: { weight: number[][]; bias: number[] }[];
  trained_in: string;
  env_steps: number;
  action_scale: number;
  control_dt: number;
  eval_return_mean: number;
  max_return: number;
  checks: { obs: number[]; action: number[] }[];
}

const clip = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function act(policy: MlpPolicy, obs: ArrayLike<number>): number[] {
  let x = Array.from(obs, (v, i) => clip((v - policy.obs_mean[i]) / policy.obs_std[i], -policy.obs_clip, policy.obs_clip));
  policy.layers.forEach((layer, li) => {
    const out = layer.bias.slice();
    for (let i = 0; i < x.length; i++) {
      const row = layer.weight[i];
      const xi = x[i];
      for (let j = 0; j < out.length; j++) out[j] += xi * row[j];
    }
    x = li < policy.layers.length - 1 ? out.map(Math.tanh) : out;
  });
  return x.map((v) => clip(v, -1, 1));
}

export function checkPolicy(policy: MlpPolicy): void {
  if (policy.format !== 'robot-learning/mlp-policy@1') throw new Error(`Unsupported policy format: ${policy.format}`);
}
