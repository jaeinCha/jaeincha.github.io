import { ALGORITHMS, CODE_REPOS } from '../data/site';

/**
 * Turns "owner/repo" or "owner/repo/path/to/folder" into a GitHub URL.
 * Paths point at the default branch.
 */
export function githubUrl(spec: string, branch = 'main'): string {
  const [owner, repo, ...path] = spec.split('/');
  const base = `https://github.com/${owner}/${repo}`;
  return path.length ? `${base}/tree/${branch}/${path.join('/')}` : base;
}

/** GitHub URL for a file in the robotics-algorithms repo. */
export const algorithmsFileUrl = (file: string) =>
  `https://github.com/${ALGORITHMS.repo}/blob/${ALGORITHMS.branch}/${file}`;

/** GitHub URL for a file in one of the code repos in CODE_REPOS. */
export function repoFileUrl(repo: keyof typeof CODE_REPOS, file: string): string {
  const r = CODE_REPOS[repo];
  return `https://github.com/${r.repo}/blob/${r.branch}/${file}`;
}
