/**
 * Demo components for LiveLab entries with `status: live` in
 * src/data/livelab.yaml. Add one line here per new demo.
 */
import AStarDemo from '../components/demos/AStarDemo.astro';
import BfsDfsDemo from '../components/demos/BfsDfsDemo.astro';
import DijkstraDemo from '../components/demos/DijkstraDemo.astro';
import CartPoleDemo from '../components/demos/CartPoleDemo.astro';

export const DEMO_COMPONENTS: Record<string, typeof AStarDemo> = {
  'bfs-dfs': BfsDfsDemo,
  dijkstra: DijkstraDemo,
  astar: AStarDemo,
  ppo: CartPoleDemo,
};

/**
 * Whether each demo's data is present in this build. The cart-pole demo needs
 * the robot-learning submodule; until it's checked out, LiveLab lists the
 * entry as planned instead of linking to a demo that can't run.
 */
const learningAssets = import.meta.glob('/learning/assets/cartpole.xml', { query: '?raw', import: 'default' });
export const DEMO_AVAILABLE: Record<string, boolean> = {
  'bfs-dfs': true,
  dijkstra: true,
  astar: true,
  ppo: Object.keys(learningAssets).length > 0,
};
