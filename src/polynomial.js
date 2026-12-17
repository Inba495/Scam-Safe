const MAX_DEGREE = 512;

function clean(coefficients) {
  while (coefficients.length > 1 && coefficients[coefficients.length - 1] === 0) coefficients.pop();
  return coefficients;
}

function add(left, right, sign = 1) {
  const result = Array.from({ length: Math.max(left.length, right.length) }, (_, index) =>
    (left[index] || 0) + sign * (right[index] || 0)
  );
  if (result.some(value => !Number.isFinite(value))) throw new Error('The coefficients are too large to calculate.');
  return clean(result);
}

function multiply(left, right) {
  const result = Array(left.length + right.length - 1).fill(0);
  for (let leftPower = 0; leftPower < left.length; leftPower++) {
    if (left[leftPower] === 0) continue;
    for (let rightPower = 0; rightPower < right.length; rightPower++) {
      if (right[rightPower] === 0) continue;
      const power = leftPower + rightPower;
      if (power > MAX_DEGREE) throw new Error(`Please keep polynomial degree at or below ${MAX_DEGREE}.`);
      result[power] += left[leftPower] * right[rightPower];
    }
  }
  if (result.some(value => !Number.isFinite(value))) throw new Error('The coefficients are too large to calculate.');
  return clean(result);
}

function tokenize(source) {
  const tokens = [];
  const pattern = /\s*(\d+(?:\.\d*)?|\.\d+|[xX]|[()+\-*/^=])/gy;
  let position = 0;
  while (position < source.length) {
    pattern.lastIndex = position;
    const match = pattern.exec(source);
    if (!match) throw new Error(`I couldn't read “${source.slice(position, position + 12)}”.`);
    tokens.push(match[1].toLowerCase());
    position = pattern.lastIndex;
  }
  const expanded = [];
  for (const token of tokens) {
    const previous = expanded[expanded.length - 1];
    if (previous && /^(?:\d+(?:\.\d*)?|\.\d+|x|\))$/.test(previous) &&
      /^(?:\d+(?:\.\d*)?|\.\d+|x|\()$/.test(token)) expanded.push('*');
    expanded.push(token);
  }
  return expanded;
}

function parseSide(tokens) {
  let position = 0;
  const parseAdd = () => {
    let value = parseMultiply();
    while (tokens[position] === '+' || tokens[position] === '-') {
      const sign = tokens[position++] === '+' ? 1 : -1;
      value = add(value, parseMultiply(), sign);
    }
    return value;
  };
  const parseMultiply = () => {
    let value = parseUnary();
    while (tokens[position] === '*' || tokens[position] === '/') {
      const operator = tokens[position++];
      const right = parseUnary();
      if (operator === '*') {
        value = multiply(value, right);
      } else {
        if (right.length !== 1 || right[0] === 0) throw new Error('Division must be by a non-zero constant.');
        value = clean(value.map(coefficient => coefficient / right[0]));
      }
    }
    return value;
  };
  const parseUnary = () => {
    if (tokens[position] === '+') { position++; return parseUnary(); }
    if (tokens[position] === '-') {
      position++;
      return parseUnary().map(coefficient => -coefficient);
    }
    return parsePower();
  };
  const parsePower = () => {
    const base = parsePrimary();
    if (tokens[position] !== '^') return base;
    position++;
    const exponent = parseUnary();
    if (exponent.length !== 1 || !Number.isInteger(exponent[0]) || exponent[0] < 0 || exponent[0] > MAX_DEGREE) {
      throw new Error(`Powers must be whole numbers from 0 to ${MAX_DEGREE}.`);
    }
    let result = [1];
    let factor = base;
    let power = exponent[0];
    while (power > 0) {
      if (power % 2 === 1) result = multiply(result, factor);
      power = Math.floor(power / 2);
      if (power > 0) factor = multiply(factor, factor);
    }
    return result;
  };
  const parsePrimary = () => {
    const token = tokens[position++];
    if (token === '(') {
      const value = parseAdd();
      if (tokens[position++] !== ')') throw new Error('Add a closing parenthesis.');
      return value;
    }
    if (token === 'x') return [0, 1];
    if (token && /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(token)) return [Number(token)];
    throw new Error('Enter a polynomial using x, numbers, and parentheses.');
  };

  if (!tokens.length) throw new Error('Enter an expression first.');
  const result = parseAdd();
  if (position !== tokens.length) throw new Error('Check the expression for an extra symbol.');
  return result;
}

export function parsePolynomial(expression) {
  if (typeof expression !== 'string' || expression.length > 1000) {
    throw new Error('Please keep each expression under 1,000 characters.');
  }
  const source = expression.trim()
    .replace(/[×·]/g, '*')
    .replace(/[÷]/g, '/')
    .replace(/[−–]/g, '-')
    .replace(/[＋]/g, '+')
    .replace(/^(?:y|f\s*\(\s*x\s*\))\s*=\s*/i, '');
  if (!source) throw new Error('Enter an expression first.');
  const tokens = tokenize(source);
  const equals = tokens.reduce((indexes, token, index) => token === '=' ? [...indexes, index] : indexes, []);
  if (equals.length > 1) throw new Error('Use only one equals sign in an equation.');
  if (!equals.length) return parseSide(tokens);
  const split = equals[0];
  if (split === 0 || split === tokens.length - 1) throw new Error('Add an expression on both sides of the equals sign.');
  return add(parseSide(tokens.slice(0, split)), parseSide(tokens.slice(split + 1)), -1);
}

export function evaluatePolynomial(coefficients, x) {
  let result = 0;
  for (let index = coefficients.length - 1; index >= 0; index--) result = result * x + coefficients[index];
  return result;
}

function normalized(coefficients) {
  const values = clean([...coefficients]);
  const magnitude = Math.max(...values.map(Math.abs));
  if (!magnitude) return [0];
  return clean(values.map(value => value / magnitude));
}

function evaluateScaled(coefficients, x) {
  let value = 0;
  let scale = 0;
  const absoluteX = Math.abs(x);
  for (let index = coefficients.length - 1; index >= 0; index--) {
    value = value * x + coefficients[index];
    scale = scale * absoluteX + Math.abs(coefficients[index]);
    if (Math.max(Math.abs(value), scale) > 1e150) {
      value *= 1e-150;
      scale *= 1e-150;
    }
  }
  return { value, ratio: Math.abs(value) / Math.max(scale, 1e-150) };
}

function rootBound(coefficients) {
  const leading = Math.abs(coefficients[coefficients.length - 1]);
  let bound = 1;
  for (let index = 0; index < coefficients.length - 1; index++) {
    bound = Math.max(bound, 1 + Math.abs(coefficients[index] / leading));
  }
  return Math.min(bound, 1e6);
}

function deduplicate(values) {
  return values.sort((left, right) => left - right).filter((value, index, list) =>
    index === 0 || Math.abs(value - list[index - 1]) > 1e-7 * Math.max(1, Math.abs(value))
  );
}

export function findRealRoots(polynomial, minimum = -Infinity, maximum = Infinity) {
  const coefficients = normalized(polynomial);
  const degree = coefficients.length - 1;
  if (degree < 1) return [];
  const bound = rootBound(coefficients);
  const low = Math.max(-bound, minimum);
  const high = Math.min(bound, maximum);
  if (low > high) return [];
  if (degree === 1) {
    const root = -coefficients[0] / coefficients[1];
    return Number.isFinite(root) && root >= low && root <= high ? [root] : [];
  }

  const derivative = coefficients.slice(1).map((coefficient, index) => coefficient * (index + 1));
  const critical = findRealRoots(derivative, low, high);
  const points = [low, ...critical.filter(value => value > low && value < high), high];
  const roots = [];
  const values = points.map(point => evaluateScaled(coefficients, point));
  values.forEach((value, index) => {
    if (value.ratio < 1e-9) roots.push(points[index]);
  });
  for (let index = 0; index < points.length - 1; index++) {
    let left = points[index];
    let right = points[index + 1];
    let leftValue = values[index].value;
    let rightValue = values[index + 1].value;
    if (!Number.isFinite(leftValue) || !Number.isFinite(rightValue) ||
      values[index].ratio < 1e-9 || values[index + 1].ratio < 1e-9 ||
      leftValue === 0 || rightValue === 0 || Math.sign(leftValue) === Math.sign(rightValue)) continue;
    for (let iteration = 0; iteration < 90; iteration++) {
      const middle = left + (right - left) / 2;
      const middleResult = evaluateScaled(coefficients, middle);
      if (middleResult.ratio < 1e-13 || right - left < 1e-12 * Math.max(1, Math.abs(middle))) {
        left = right = middle;
        break;
      }
      if (Math.sign(middleResult.value) === Math.sign(leftValue)) {
        left = middle;
        leftValue = middleResult.value;
      } else {
        right = middle;
        rightValue = middleResult.value;
      }
    }
    roots.push(left + (right - left) / 2);
  }
  return deduplicate(roots);
}
