import { evaluatePolynomial, findRealRoots, parsePolynomial } from './polynomial.js';

const $ = selector => document.querySelector(selector);
const STORAGE_KEY = 'scamsafe_math_lab_v1';
const COLORS = ['#52e5ff', '#ffd166', '#b69cff', '#ff7b9c', '#7ef4c8', '#ffad66', '#78a7ff'];
const state = {
  expressions: [],
  tables: [],
  nextId: 1,
  view: { x: 0, y: 0, scale: 42 }
};
const canvas = $('#mathGraph');
const context = canvas.getContext('2d');
let drag = null;
let drawFrame = 0;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
}

function status(message, isError = false) {
  const element = $('#mathStatus');
  element.textContent = message;
  element.dataset.error = String(isError);
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      expressions: state.expressions,
      tables: state.tables,
      nextId: state.nextId
    }));
  } catch (error) {
    status('Your current work is available, but this browser could not save it on this device.', true);
  }
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!saved || !Array.isArray(saved.expressions) || !Array.isArray(saved.tables)) return;
    state.expressions = saved.expressions.filter(item =>
      item && typeof item.id === 'string' && typeof item.expression === 'string'
    ).slice(0, 12);
    state.tables = saved.tables.filter(item =>
      item && typeof item.id === 'string' && Array.isArray(item.rows)
    ).slice(0, 12);
    state.nextId = Number.isSafeInteger(saved.nextId) && saved.nextId > 0 ? saved.nextId : 1;
  } catch (error) {
    status('Saved math workspace data could not be read. You can continue with a fresh workspace.', true);
    state.expressions = [];
    state.tables = [];
  }
}

function id() {
  state.nextId += 1;
  return String(state.nextId);
}

function expressionById(expressionId) {
  return state.expressions.find(item => item.id === expressionId);
}

function renderExpressions() {
  const list = $('#mathExpressionList');
  list.replaceChildren();
  state.expressions.forEach((item, index) => {
    const row = document.createElement('article');
    row.className = 'math-expression';
    row.dataset.hidden = String(!item.visible);

    const heading = document.createElement('div');
    heading.className = 'math-expression-top';
    const color = document.createElement('span');
    color.className = 'math-expression-color';
    color.style.color = item.color;
    color.style.background = item.color;
    color.setAttribute('aria-hidden', 'true');
    const label = document.createElement('label');
    label.className = 'math-expression-label';
    label.htmlFor = `math-expression-${item.id}`;
    label.textContent = `f${index + 1}(x)`;
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.textContent = item.visible ? 'Hide' : 'Show';
    toggle.setAttribute('aria-label', `${item.visible ? 'Hide' : 'Show'} function ${index + 1}`);
    toggle.addEventListener('click', () => {
      item.visible = !item.visible;
      persist();
      renderExpressions();
      scheduleDraw();
    });
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Remove function ${index + 1}`);
    remove.addEventListener('click', () => {
      state.expressions = state.expressions.filter(expression => expression.id !== item.id);
      state.tables.forEach(table => {
        if (table.expressionId === item.id) table.expressionId = state.expressions[0]?.id || '';
      });
      persist();
      renderExpressions();
      renderTables();
      scheduleDraw();
    });
    heading.append(color, label, toggle, remove);

    const input = document.createElement('input');
    input.className = 'math-expression-input';
    input.id = `math-expression-${item.id}`;
    input.type = 'text';
    input.value = item.expression;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', `Polynomial expression ${index + 1}`);
    input.addEventListener('input', () => {
      item.expression = input.value;
      persist();
      renderTables();
      scheduleDraw();
    });
    const actions = document.createElement('div');
    actions.className = 'math-expression-actions';
    const graphButton = document.createElement('button');
    graphButton.type = 'button';
    graphButton.className = 'math-btn primary';
    graphButton.textContent = 'Graph';
    graphButton.addEventListener('click', () => {
      item.visible = true;
      persist();
      renderExpressions();
      scheduleDraw();
      canvas.focus({ preventScroll: true });
    });
    const solveButton = document.createElement('button');
    solveButton.type = 'button';
    solveButton.className = 'math-btn';
    solveButton.textContent = 'Solve';
    solveButton.addEventListener('click', () => solveExpression(item));
    actions.append(graphButton, solveButton);
    row.append(heading, input, actions);
    list.append(row);
  });
  if (!state.expressions.length) {
    const empty = document.createElement('p');
    empty.className = 'math-empty';
    empty.textContent = 'Add an expression to start graphing.';
    list.append(empty);
  }
}

function formatNumber(value) {
  if (Math.abs(value) < 1e-10) return '0';
  return Number(value.toPrecision(8)).toString();
}

function solveExpression(item) {
  try {
    const polynomial = parsePolynomial(item.expression);
    const roots = findRealRoots(polynomial);
    const degree = polynomial.length - 1;
    const result = degree < 1
      ? Math.abs(polynomial[0]) < 1e-12 ? 'Every real x is a solution.' : 'No real solutions.'
      : roots.length
        ? `Real solution${roots.length === 1 ? '' : 's'} (numerical): ${roots.map(root => `x ≈ ${formatNumber(root)}`).join(' · ')}`
        : 'No real solutions found.';
    const equation = item.expression.includes('=') ? item.expression : `${item.expression} = 0`;
    $('#mathResult').textContent = `${equation}\n${result}`;
    item.visible = true;
    persist();
    renderExpressions();
    scheduleDraw();
    status('Solved using numerical real-root approximation. Repeated and complex roots are not listed as distinct real solutions.');
  } catch (error) {
    status(error.message, true);
    $('#mathResult').textContent = '';
  }
}

function niceStep(value) {
  const power = Math.pow(10, Math.floor(Math.log10(value)));
  const fraction = value / power;
  return (fraction < 1.5 ? 1 : fraction < 3.5 ? 2 : fraction < 7.5 ? 5 : 10) * power;
}

function drawGraph() {
  drawFrame = 0;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(rect.width * ratio);
  canvas.height = Math.round(rect.height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  const width = rect.width;
  const height = rect.height;
  const scale = state.view.scale;
  const xMin = state.view.x - width / (2 * scale);
  const xMax = state.view.x + width / (2 * scale);
  const yMin = state.view.y - height / (2 * scale);
  const yMax = state.view.y + height / (2 * scale);
  const toScreen = (x, y) => [width / 2 + (x - state.view.x) * scale, height / 2 - (y - state.view.y) * scale];
  context.clearRect(0, 0, width, height);
  context.fillStyle = '#071522';
  context.fillRect(0, 0, width, height);

  const step = niceStep(82 / scale);
  context.lineWidth = 1;
  context.strokeStyle = 'rgba(107,162,190,.16)';
  context.fillStyle = 'rgba(177,211,226,.7)';
  context.font = '11px "IBM Plex Mono", monospace';
  context.beginPath();
  for (let x = Math.ceil(xMin / step) * step; x <= xMax; x += step) {
    const [screenX] = toScreen(x, 0);
    context.moveTo(screenX, 0);
    context.lineTo(screenX, height);
    if (Math.abs(x) > step / 100) context.fillText(formatNumber(x), screenX + 4, Math.max(12, Math.min(height - 4, toScreen(0, 0)[1] + 14)));
  }
  for (let y = Math.ceil(yMin / step) * step; y <= yMax; y += step) {
    const [, screenY] = toScreen(0, y);
    context.moveTo(0, screenY);
    context.lineTo(width, screenY);
    if (Math.abs(y) > step / 100) context.fillText(formatNumber(y), Math.max(4, Math.min(width - 35, toScreen(0, 0)[0] + 5)), screenY - 4);
  }
  context.stroke();
  context.strokeStyle = 'rgba(210,240,250,.72)';
  context.lineWidth = 1.5;
  context.beginPath();
  const [axisX, axisY] = toScreen(0, 0);
  if (axisY >= 0 && axisY <= height) { context.moveTo(0, axisY); context.lineTo(width, axisY); }
  if (axisX >= 0 && axisX <= width) { context.moveTo(axisX, 0); context.lineTo(axisX, height); }
  context.stroke();

  let errors = 0;
  state.expressions.forEach(item => {
    if (!item.visible) return;
    let polynomial;
    try { polynomial = parsePolynomial(item.expression); } catch (error) { errors++; return; }
    context.strokeStyle = item.color;
    context.lineWidth = 2.5;
    context.shadowColor = item.color;
    context.shadowBlur = 7;
    context.beginPath();
    let drawing = false;
    const samples = Math.ceil(width * 1.25);
    for (let sample = 0; sample <= samples; sample++) {
      const x = xMin + (xMax - xMin) * sample / samples;
      const y = evaluatePolynomial(polynomial, x);
      const [screenX, screenY] = toScreen(x, y);
      if (!Number.isFinite(y) || Math.abs(screenY) > height * 8) { drawing = false; continue; }
      if (!drawing) { context.moveTo(screenX, screenY); drawing = true; }
      else context.lineTo(screenX, screenY);
    }
    context.stroke();
    context.shadowBlur = 0;
    try {
      findRealRoots(polynomial, xMin, xMax).forEach(root => {
        const [screenX, screenY] = toScreen(root, 0);
        if (screenX < 0 || screenX > width || screenY < 0 || screenY > height) return;
        context.beginPath();
        context.fillStyle = item.color;
        context.arc(screenX, screenY, 4, 0, Math.PI * 2);
        context.fill();
      });
    } catch (error) {
      errors++;
    }
  });
  if (errors) status('Some expressions need attention. Check their syntax and try again.', true);
}

function scheduleDraw() {
  if (!drawFrame) drawFrame = requestAnimationFrame(drawGraph);
}

function renderTables() {
  const list = $('#mathTableList');
  list.replaceChildren();
  if (!state.tables.length) {
    const empty = document.createElement('div');
    empty.className = 'math-empty';
    empty.textContent = 'Create a table to enter x-values and calculate outputs.';
    list.append(empty);
    return;
  }
  state.tables.forEach((table, tableIndex) => {
    const card = document.createElement('article');
    card.className = 'math-table-card';
    const header = document.createElement('header');
    const title = document.createElement('h3');
    title.textContent = `TABLE ${String(tableIndex + 1).padStart(2, '0')}`;
    const expressionPicker = document.createElement('select');
    expressionPicker.className = 'math-table-expression';
    expressionPicker.setAttribute('aria-label', `Choose function for table ${tableIndex + 1}`);
    state.expressions.forEach((expression, expressionIndex) => {
      const option = document.createElement('option');
      option.value = expression.id;
      option.textContent = `f${expressionIndex + 1}(x)`;
      option.selected = expression.id === table.expressionId;
      expressionPicker.append(option);
    });
    expressionPicker.disabled = !state.expressions.length;
    expressionPicker.addEventListener('change', () => {
      table.expressionId = expressionPicker.value;
      persist();
      renderTables();
    });
    const toolbar = document.createElement('div');
    toolbar.className = 'math-table-toolbar';
    const addRow = document.createElement('button');
    addRow.type = 'button';
    addRow.textContent = '＋ Row';
    addRow.addEventListener('click', () => {
      table.rows.push('');
      persist();
      renderTables();
    });
    const removeTable = document.createElement('button');
    removeTable.type = 'button';
    removeTable.textContent = 'Remove table';
    removeTable.addEventListener('click', () => {
      state.tables = state.tables.filter(item => item.id !== table.id);
      persist();
      renderTables();
    });
    toolbar.append(addRow, removeTable);
    header.append(title, expressionPicker, toolbar);

    const scroll = document.createElement('div');
    scroll.className = 'math-table-scroll';
    const tableElement = document.createElement('table');
    tableElement.className = 'math-table';
    const tableHead = document.createElement('thead');
    const headingRow = document.createElement('tr');
    ['#', 'x', 'f(x)', ''].forEach(text => {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = text;
      headingRow.append(cell);
    });
    tableHead.append(headingRow);
    const body = document.createElement('tbody');
    table.rows.forEach((xValue, rowIndex) => {
      const row = document.createElement('tr');
      const number = document.createElement('td');
      number.textContent = String(rowIndex + 1);
      const inputCell = document.createElement('td');
      const input = document.createElement('input');
      input.type = 'number';
      input.step = 'any';
      input.value = xValue;
      input.setAttribute('aria-label', `Table ${tableIndex + 1}, row ${rowIndex + 1}, x value`);
      input.addEventListener('input', () => {
        table.rows[rowIndex] = input.value;
        persist();
        const outputCell = row.querySelector('.math-y');
        outputCell.textContent = tableOutput(table, input.value);
      });
      inputCell.append(input);
      const outputCell = document.createElement('td');
      outputCell.className = 'math-y';
      outputCell.textContent = tableOutput(table, xValue);
      const deleteCell = document.createElement('td');
      const deleteRow = document.createElement('button');
      deleteRow.type = 'button';
      deleteRow.className = 'math-btn';
      deleteRow.textContent = '×';
      deleteRow.setAttribute('aria-label', `Remove row ${rowIndex + 1} from table ${tableIndex + 1}`);
      deleteRow.addEventListener('click', () => {
        table.rows.splice(rowIndex, 1);
        persist();
        renderTables();
      });
      deleteCell.append(deleteRow);
      row.append(number, inputCell, outputCell, deleteCell);
      body.append(row);
    });
    tableElement.append(tableHead, body);
    scroll.append(tableElement);
    card.append(header, scroll);
    list.append(card);
  });
}

function tableOutput(table, xValue) {
  if (xValue === '' || !Number.isFinite(Number(xValue))) return '—';
  const expression = expressionById(table.expressionId);
  if (!expression) return 'Add an expression';
  try {
    const output = evaluatePolynomial(parsePolynomial(expression.expression), Number(xValue));
    return Number.isFinite(output) ? formatNumber(output) : 'Outside numeric range';
  } catch (error) {
    return 'Check expression';
  }
}

function addExpression(value = 'x^2 - 4') {
  if (state.expressions.length >= 12) {
    status('You can graph up to 12 expressions at once.', true);
    return;
  }
  const item = { id: id(), expression: value, color: COLORS[state.expressions.length % COLORS.length], visible: true };
  state.expressions.push(item);
  state.tables.forEach(table => {
    if (!table.expressionId) table.expressionId = item.id;
  });
  persist();
  renderExpressions();
  renderTables();
  scheduleDraw();
  $('#math-expression-' + item.id).focus();
}

function addTable() {
  if (state.tables.length >= 12) {
    status('You can create up to 12 tables in this workspace.', true);
    return;
  }
  state.tables.push({
    id: id(),
    expressionId: state.expressions[0]?.id || '',
    rows: ['-2', '-1', '0', '1', '2']
  });
  persist();
  renderTables();
}

$('#mathAddExpression').addEventListener('click', () => addExpression(''));
$('#mathAddTable').addEventListener('click', addTable);
$('#mathAddTableTop').addEventListener('click', addTable);
$('#mathZoomIn').addEventListener('click', () => { state.view.scale = Math.min(800, state.view.scale * 1.25); scheduleDraw(); });
$('#mathZoomOut').addEventListener('click', () => { state.view.scale = Math.max(8, state.view.scale / 1.25); scheduleDraw(); });
$('#mathResetView').addEventListener('click', () => { state.view = { x: 0, y: 0, scale: 42 }; scheduleDraw(); });
canvas.addEventListener('pointerdown', event => {
  drag = { x: event.clientX, y: event.clientY, originX: state.view.x, originY: state.view.y };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  const rect = canvas.getBoundingClientRect();
  const x = state.view.x + (event.clientX - rect.left - rect.width / 2) / state.view.scale;
  const y = state.view.y - (event.clientY - rect.top - rect.height / 2) / state.view.scale;
  $('#mathCoordinates').textContent = `x ${formatNumber(x)} · y ${formatNumber(y)}`;
  if (!drag) return;
  state.view.x = drag.originX - (event.clientX - drag.x) / state.view.scale;
  state.view.y = drag.originY + (event.clientY - drag.y) / state.view.scale;
  scheduleDraw();
});
canvas.addEventListener('pointerup', () => { drag = null; });
canvas.addEventListener('pointercancel', () => { drag = null; });
canvas.addEventListener('wheel', event => {
  event.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const anchorX = state.view.x + (event.clientX - rect.left - rect.width / 2) / state.view.scale;
  const anchorY = state.view.y - (event.clientY - rect.top - rect.height / 2) / state.view.scale;
  const nextScale = Math.max(8, Math.min(800, state.view.scale * (event.deltaY < 0 ? 1.12 : 1 / 1.12)));
  state.view.x = anchorX - (event.clientX - rect.left - rect.width / 2) / nextScale;
  state.view.y = anchorY + (event.clientY - rect.top - rect.height / 2) / nextScale;
  state.view.scale = nextScale;
  scheduleDraw();
}, { passive: false });
window.addEventListener('resize', scheduleDraw);
window.addEventListener('hashchange', scheduleDraw);

load();
if (!state.expressions.length) state.expressions = [
  { id: id(), expression: 'x^3 - 3x', color: COLORS[0], visible: true },
  { id: id(), expression: 'x^2 - 4', color: COLORS[1], visible: true }
];
renderExpressions();
renderTables();
scheduleDraw();
