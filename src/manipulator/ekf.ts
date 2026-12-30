/**
 * Extended Kalman filter for the base pose: wheel odometry predicts, and range
 * and bearing to markers on the walls correct.
 */
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class BaseEKF {
  x: number[]; // x, y, yaw
  P = [[1e-4, 0, 0], [0, 1e-4, 0], [0, 0, 1e-5]];

  constructor(pose: number[]) {
    this.x = pose.slice();
  }

  // [region predict]
  /** Moves the estimate by the measured body velocity, and grows the uncertainty. */
  predict(vx: number, vy: number, w: number, dt: number) {
    const yaw = this.x[2];
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    this.x[0] += (c * vx - s * vy) * dt;
    this.x[1] += (s * vx + c * vy) * dt;
    this.x[2] += w * dt;

    const F = [[1, 0, (-s * vx - c * vy) * dt], [0, 1, (c * vx - s * vy) * dt], [0, 0, 1]];
    const FP = F.map((row) => [0, 1, 2].map((j) => row.reduce((t, v, k) => t + v * this.P[k][j], 0)));
    this.P = FP.map((row) => F.map((f) => row.reduce((t, v, k) => t + v * f[k], 0)));
    const speed = Math.hypot(vx, vy);
    this.P[0][0] += (0.002 + 0.02 * speed) ** 2 * dt;
    this.P[1][1] += (0.002 + 0.02 * speed) ** 2 * dt;
    this.P[2][2] += (0.002 + 0.03 * Math.abs(w)) ** 2 * dt;
  }
  // [endregion]

  // [region correct]
  /** Corrects with the range and bearing to one marker at a known position. */
  correct(marker: [number, number], range: number, bearing: number, sigmaRange: number, sigmaBearing: number) {
    const dx = marker[0] - this.x[0];
    const dy = marker[1] - this.x[1];
    const r = Math.hypot(dx, dy);
    const update = (H: number[], error: number, sigma: number) => {
      const PH = this.P.map((row) => row.reduce((t, v, k) => t + v * H[k], 0));
      const S = H.reduce((t, h, k) => t + h * PH[k], sigma * sigma);
      const K = PH.map((v) => v / S);
      this.x = this.x.map((v, i) => v + K[i] * error);
      this.P = this.P.map((row, i) => row.map((v, j) => v - K[i] * PH[j]));
    };
    update([-dx / r, -dy / r, 0], range - r, sigmaRange);
    const dx2 = marker[0] - this.x[0];
    const dy2 = marker[1] - this.x[1];
    const q = dx2 * dx2 + dy2 * dy2;
    update([dy2 / q, -dx2 / q, -1], wrap(bearing - (Math.atan2(dy2, dx2) - this.x[2])), sigmaBearing);
  }
  // [endregion]
}
