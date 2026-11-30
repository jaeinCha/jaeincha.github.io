/**
 * Demo components for LiveLab entries with `status: live` in
 * src/data/livelab.yaml. Add one line here per new demo.
 */
import AStarDemo from '../components/demos/AStarDemo.astro';

export const DEMO_COMPONENTS: Record<string, typeof AStarDemo> = {
  astar: AStarDemo,
};
