export interface TokenFinding {
  line: number;
  col: number;
  rule: string;
  match: string;
}

export function checkSource(text: string, filePath?: string): TokenFinding[];
export function lintDirectory(
  dir: string,
  options?: { exclude?: string[] },
): { files: number; findings: Array<TokenFinding & { file: string }> };
export function main(argv?: string[], cwd?: string): number;
