export interface TestResult {
  index: number;
  description: string;
  passed: boolean;
  expected?: any;
  received?: any;
  error?: string;
}

export interface EvaluationOutcome extends Array<TestResult> {
  logs: string[];
  output: string;
  error?: string;
}
