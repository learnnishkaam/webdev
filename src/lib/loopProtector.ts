/**
 * Loop Protector Utility for LearnNishkaam Studio
 *
 * Automatically guards JavaScript and TypeScript loops against runaway infinite execution
 * that could freeze the browser or desktop UI thread.
 *
 * Injects non-intrusive guards into `for`, `while`, and `do-while` loops that monitor
 * iteration counts and elapsed wall-clock execution time.
 */

export interface LoopProtectorOptions {
  timeoutMs?: number;
  maxIterations?: number;
}

export function protectLoops(
  code: string,
  options: LoopProtectorOptions = {}
): string {
  if (!code || typeof code !== 'string') return code;

  const timeoutMs = options.timeoutMs ?? 1500;
  const maxIterations = options.maxIterations ?? 500000;

  let result = '';
  let i = 0;
  const n = code.length;
  let loopId = 0;

  function isWhitespace(ch: string): boolean {
    return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r';
  }

  function isWordChar(ch: string): boolean {
    return (
      (ch >= 'a' && ch <= 'z') ||
      (ch >= 'A' && ch <= 'Z') ||
      (ch >= '0' && ch <= '9') ||
      ch === '_' ||
      ch === '$'
    );
  }

  while (i < n) {
    const ch = code[i];

    // 1. Skip single-line comments
    if (ch === '/' && code[i + 1] === '/') {
      const end = code.indexOf('\n', i + 2);
      if (end === -1) {
        result += code.slice(i);
        break;
      } else {
        result += code.slice(i, end + 1);
        i = end + 1;
        continue;
      }
    }

    // 2. Skip multi-line comments
    if (ch === '/' && code[i + 1] === '*') {
      const end = code.indexOf('*/', i + 2);
      if (end === -1) {
        result += code.slice(i);
        break;
      } else {
        result += code.slice(i, end + 2);
        i = end + 2;
        continue;
      }
    }

    // 3. Skip strings (single, double, template literals)
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      let str = quote;
      i++;
      while (i < n) {
        const c = code[i];
        if (c === '\\') {
          str += c + (code[i + 1] || '');
          i += 2;
        } else if (c === quote) {
          str += c;
          i++;
          break;
        } else {
          str += c;
          i++;
        }
      }
      result += str;
      continue;
    }

    // 4. Check for loop keywords: for, while, do
    const prevChar = i > 0 ? code[i - 1] : ' ';
    const isKeywordStart = !isWordChar(prevChar);

    if (isKeywordStart) {
      if (code.startsWith('while', i) && !isWordChar(code[i + 5] || '')) {
        let backIdx = i - 1;
        while (backIdx >= 0 && isWhitespace(code[backIdx])) backIdx--;
        const isDoWhileEnd = backIdx >= 0 && code[backIdx] === '}';

        if (!isDoWhileEnd) {
          const loopHeaderStart = i;
          i += 5;
          while (i < n && isWhitespace(code[i])) i++;
          if (code[i] === '(') {
            let parenDepth = 1;
            i++;
            while (i < n && parenDepth > 0) {
              if (code[i] === '(') parenDepth++;
              else if (code[i] === ')') parenDepth--;
              i++;
            }
            while (i < n && isWhitespace(code[i])) i++;
            const guardVar = `_lp_${loopId++}`;
            const guardInit = `var ${guardVar} = { c: 0, t: Date.now() }; `;
            const guardCheck = `if ((++${guardVar}.c % 1024 === 0 && (Date.now() - ${guardVar}.t > ${timeoutMs})) || ${guardVar}.c > ${maxIterations}) { throw new Error("Infinite loop detected: loop exceeded execution threshold. Check your loop exit conditions."); } `;

            if (code[i] === '{') {
              i++;
              result += guardInit + code.slice(loopHeaderStart, i) + ' ' + guardCheck;
              continue;
            } else {
              result += guardInit + code.slice(loopHeaderStart, i) + ' { ' + guardCheck;
              let stmtEnd = code.indexOf(';', i);
              if (stmtEnd === -1) stmtEnd = n;
              else stmtEnd += 1;
              result += code.slice(i, stmtEnd) + ' }';
              i = stmtEnd;
              continue;
            }
          }
        }
      } else if (code.startsWith('for', i) && !isWordChar(code[i + 3] || '')) {
        const loopHeaderStart = i;
        i += 3;
        while (i < n && isWhitespace(code[i])) i++;
        if (code[i] === '(') {
          let parenDepth = 1;
          i++;
          while (i < n && parenDepth > 0) {
            if (code[i] === '(') parenDepth++;
            else if (code[i] === ')') parenDepth--;
            i++;
          }
          while (i < n && isWhitespace(code[i])) i++;
          const guardVar = `_lp_${loopId++}`;
          const guardInit = `var ${guardVar} = { c: 0, t: Date.now() }; `;
          const guardCheck = `if ((++${guardVar}.c % 1024 === 0 && (Date.now() - ${guardVar}.t > ${timeoutMs})) || ${guardVar}.c > ${maxIterations}) { throw new Error("Infinite loop detected: loop exceeded execution threshold. Check your loop exit conditions."); } `;

          if (code[i] === '{') {
            i++;
            result += guardInit + code.slice(loopHeaderStart, i) + ' ' + guardCheck;
            continue;
          } else {
            result += guardInit + code.slice(loopHeaderStart, i) + ' { ' + guardCheck;
            let stmtEnd = code.indexOf(';', i);
            if (stmtEnd === -1) stmtEnd = n;
            else stmtEnd += 1;
            result += code.slice(i, stmtEnd) + ' }';
            i = stmtEnd;
            continue;
          }
        }
      } else if (code.startsWith('do', i) && !isWordChar(code[i + 2] || '')) {
        const loopHeaderStart = i;
        i += 2;
        while (i < n && isWhitespace(code[i])) i++;
        const guardVar = `_lp_${loopId++}`;
        const guardInit = `var ${guardVar} = { c: 0, t: Date.now() }; `;
        const guardCheck = `if ((++${guardVar}.c % 1024 === 0 && (Date.now() - ${guardVar}.t > ${timeoutMs})) || ${guardVar}.c > ${maxIterations}) { throw new Error("Infinite loop detected: loop exceeded execution threshold. Check your loop exit conditions."); } `;

        if (code[i] === '{') {
          i++;
          result += guardInit + code.slice(loopHeaderStart, i) + ' ' + guardCheck;
          continue;
        } else {
          result += guardInit + code.slice(loopHeaderStart, i) + ' { ' + guardCheck;
          let stmtEnd = code.indexOf('while', i);
          if (stmtEnd === -1) stmtEnd = n;
          result += code.slice(i, stmtEnd) + ' }';
          i = stmtEnd;
          continue;
        }
      }
    }

    result += code[i];
    i++;
  }

  return result;
}
