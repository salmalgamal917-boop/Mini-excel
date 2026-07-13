let rowCount = 15;
let colCount = 8;
let cellData = {}; 
let lastFocusedCell = null;
let evaluating = new Set(); 

const formulaInput = document.getElementById('formula-input');

function getColLabel(index) {
    let label = '';
    while (index >= 0) {
        label = String.fromCharCode(65 + (index % 26)) + label;
        index = Math.floor(index / 26) - 1;
    }
    return label;
}

function initGrid() {
    const headersRow = document.getElementById('headers-row');
    const tbody = document.getElementById('grid-body');
    
    headersRow.innerHTML = '';
    tbody.innerHTML = '';

    const corner = document.createElement('th');
    headersRow.appendChild(corner);

    for (let c = 0; c < colCount; c++) {
        createHeaderCell(c);
    }

    for (let r = 1; r <= rowCount; r++) {
        createRow(r);
    }
}

function createHeaderCell(colIndex) {
    const headersRow = document.getElementById('headers-row');
    const th = document.createElement('th');
    th.innerText = getColLabel(colIndex);
    headersRow.appendChild(th);
}

function createRow(rowIndex) {
    const tbody = document.getElementById('grid-body');
    const tr = document.createElement('tr');
    
    const th = document.createElement('th');
    th.innerText = rowIndex;
    tr.appendChild(th);

    for (let c = 0; c < colCount; c++) {
        tr.appendChild(createDataCell(c, rowIndex));
    }
    tbody.appendChild(tr);
}

function createDataCell(colIndex, rowIndex) {
    const td = document.createElement('td');
    const input = document.createElement('input');
    const cellId = getColLabel(colIndex) + rowIndex;
    
    input.type = 'text';
    input.className = 'cell-input';
    input.dataset.id = cellId;

    input.addEventListener('focus', handleFocus);
    input.addEventListener('blur', handleBlur);
    input.addEventListener('keydown', handleKeyDown);

    td.appendChild(input);
    return td;
}

function handleFocus(e) {
    const id = e.target.dataset.id;
    lastFocusedCell = e.target;
    e.target.value = cellData[id] || '';
    formulaInput.value = cellData[id] || '';
}

function handleBlur(e) {
    const id = e.target.dataset.id;
    const val = e.target.value.trim();
    
    if (val !== '') {
        cellData[id] = val;
    } else {
        delete cellData[id];
    }
    
    refreshAllCells();
}

function handleKeyDown(e) {
    const id = e.target.dataset.id;
    const match = id.match(/([A-Z]+)(\d+)/);
    if (!match) return;

    let colStr = match[1];
    let rowNum = parseInt(match[2]);
    let nextInput = null;

    if (e.key === 'Enter' || e.key === 'ArrowDown') {
        e.preventDefault();
        nextInput = document.querySelector(`input[data-id="${colStr}${rowNum + 1}"]`);
    } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        nextInput = document.querySelector(`input[data-id="${colStr}${rowNum - 1}"]`);
    }

    if (nextInput) {
        nextInput.focus();
    }
}

function refreshAllCells() {
    const inputs = document.querySelectorAll('.cell-input');
    inputs.forEach(input => {
        const id = input.dataset.id;
        if (document.activeElement !== input) {
            const rawValue = cellData[id];
            if (rawValue) {
                if (rawValue.toString().startsWith('=')) {
                    evaluating.clear();
                    let result = evaluateFormula(rawValue.substring(1));
                    if (typeof result === 'number' && !Number.isInteger(result)) {
                        result = parseFloat(result.toFixed(4));
                    }
                    input.value = result;
                } else {
                    input.value = rawValue;
                }
            } else {
                input.value = '';
            }
        }
    });
}

function getCellValue(id) {
    if (evaluating.has(id)) return NaN; 
    evaluating.add(id);

    const raw = cellData[id] || "";
    let val;
    if (raw.toString().startsWith('=')) {
        val = evaluateFormula(raw.substring(1));
    } else {
        val = raw;
    }
    
    const num = Number(val);
    return isNaN(num) || raw === "" ? 0 : num;
}

function evaluateFormula(exp) {
    exp = exp.toUpperCase().replace(/\s/g, ''); 
    try {
        exp = exp.replace(/SUM\(([A-Z]+)(\d+):([A-Z]+)(\d+)\)/g, (match, c1, r1, c2, r2) => {
            let sum = 0;
            let startCol = c1.charCodeAt(0);
            let endCol = c2.charCodeAt(0);
            let startRow = parseInt(r1);
            let endRow = parseInt(r2);
            
            if(startCol > endCol) [startCol, endCol] = [endCol, startCol];
            if(startRow > endRow) [startRow, endRow] = [endRow, startRow];

            for(let c = startCol; c <= endCol; c++) {
                for(let r = startRow; r <= endRow; r++) {
                    let id = String.fromCharCode(c) + r;
                    sum += getCellValue(id);
                }
            }
            return sum;
        });

        exp = exp.replace(/[A-Z]+\d+/g, (match) => {
            return getCellValue(match);
        });

        if (/^[\d\+\-\*\/\.\(\)]+$/.test(exp)) {
            return new Function('return ' + exp)(); 
        }
        return "#VALUE!";
    } catch(e) {
        return "#ERROR!";
    }
}

function addRow() {
    rowCount++;
    createRow(rowCount);
}

function addColumn() {
    createHeaderCell(colCount);
    const tbodyRows = document.querySelectorAll('#grid-body tr');
    tbodyRows.forEach((tr, index) => {
        let r = index + 1;
        tr.appendChild(createDataCell(colCount, r));
    });
    colCount++;
}

function autoSum() {
    if (!lastFocusedCell) {
        alert('الرجاء النقر على خلية فارغة أسفل الأرقام التي تريد جمعها.');
        return;
    }

    const id = lastFocusedCell.dataset.id;
    const match = id.match(/([A-Z]+)(\d+)/);
    if (!match) return;

    const colStr = match[1];
    const currentRow = parseInt(match[2]);
    
    let startRow = currentRow - 1;
    while (startRow > 0) {
        if (!cellData[`${colStr}${startRow}`]) {
            break; 
        }
        startRow--;
    }
    startRow++; 

    if (startRow >= currentRow) {
        alert('لا توجد بيانات أعلى هذه الخلية لجمعها.');
        return;
    }

    const formula = `=SUM(${colStr}${startRow}:${colStr}${currentRow - 1})`;
    cellData[id] = formula;
    lastFocusedCell.value = formula;
    formulaInput.value = formula;
    refreshAllCells();
    lastFocusedCell.blur(); 
}

function clearAll() {
    if(confirm('هل أنت متأكد من مسح جميع بيانات الجدول؟')) {
        cellData = {};
        formulaInput.value = '';
        refreshAllCells();
    }
}

window.onload = initGrid;
