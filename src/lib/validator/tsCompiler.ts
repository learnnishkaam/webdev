import ts from 'typescript';

export interface TsCheckResult {
  passed: boolean;
  diagnostics: string[];
  compiledJs: string;
}

/**
 * Type-checks TypeScript source code using the TypeScript compiler API
 * (`tsc --noEmit` equivalent) and emits JavaScript for runtime execution.
 */
export function checkAndCompileTypeScript(code: string): TsCheckResult {
  const fileName = 'solution.ts';
  const compilerOptions: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    strict: false,
    noEmitOnError: false,
    skipLibCheck: true,
    noLib: true,
  };

  const host = ts.createCompilerHost(compilerOptions);
  const origGetSourceFile = host.getSourceFile.bind(host);
  host.getSourceFile = (name, languageVersion) => {
    if (name === fileName) {
      return ts.createSourceFile(name, code, languageVersion);
    }
    return origGetSourceFile(name, languageVersion);
  };
  host.fileExists = (name) => name === fileName;
  host.readFile = (name) => (name === fileName ? code : undefined);

  const program = ts.createProgram([fileName], compilerOptions, host);
  const syntacticDiagnostics = program.getSyntacticDiagnostics();
  const semanticDiagnostics = program.getSemanticDiagnostics();

  const allDiagnostics = [...syntacticDiagnostics, ...semanticDiagnostics]
    .filter((d) => {
      // Ignore missing lib errors when noLib is true (e.g. console, Array, Promise)
      const msg = ts.flattenDiagnosticMessageText(d.messageText, '\n');
      return !msg.includes("Cannot find name 'console'") &&
        !msg.includes("Cannot find global type") &&
        !msg.includes("Cannot find name 'Promise'") &&
        !msg.includes("Cannot find name 'Array'") &&
        !msg.includes("Cannot find name 'Record'") &&
        !msg.includes("Cannot find name 'Partial'");
    })
    .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'));

  const transpileResult = ts.transpileModule(code, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.None,
    },
  });

  return {
    passed: allDiagnostics.length === 0,
    diagnostics: allDiagnostics,
    compiledJs: transpileResult.outputText,
  };
}
