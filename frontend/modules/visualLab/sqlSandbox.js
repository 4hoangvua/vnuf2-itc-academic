// ====================================================================
// CORE SANDBOX THỰC THI SQL THUẦN JAVASCRIPT (ZERO WASM / ZERO CDN)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// - Hỗ trợ: CREATE TABLE, INSERT INTO, SELECT (DISTINCT, AS, COUNT),
//   INNER/LEFT JOIN, WHERE (=, !=, <>, >, <, >=, <=, LIKE, IN, IS NULL,
//   AND, OR, ngoặc đơn), ORDER BY (ASC/DESC), LIMIT, UPDATE, DELETE.
// - Kiểm tra ràng buộc PRIMARY KEY / NOT NULL và trả về thông báo lỗi
//   tiếng Việt thân thiện cho sinh viên mới làm quen SQL.
// ====================================================================

function stripCommentsAndSplitStatements(sqlText) {
  const src = String(sqlText || '');
  const statements = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;
  let i = 0;

  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];

    if (!inSingle && !inDouble) {
      if (ch === '-' && next === '-') {
        while (i < src.length && src[i] !== '\n') i += 1;
        current += ' ';
        continue;
      }
      if (ch === '/' && next === '*') {
        i += 2;
        while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i += 1;
        i += 2;
        current += ' ';
        continue;
      }
      if (ch === ';') {
        const trimmed = current.trim();
        if (trimmed) statements.push(trimmed);
        current = '';
        i += 1;
        continue;
      }
    }

    if (ch === "'" && !inDouble) {
      current += ch;
      if (inSingle && next === "'") {
        current += next;
        i += 2;
        continue;
      }
      inSingle = !inSingle;
      i += 1;
      continue;
    }

    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      current += ch;
      i += 1;
      continue;
    }

    current += ch;
    i += 1;
  }

  if (inSingle) {
    throw new Error('Chuỗi chữ đang mở dấu nháy đơn (\') nhưng chưa đóng lại.');
  }
  if (inDouble) {
    throw new Error('Chuỗi hoặc tên đang mở dấu nháy kép (") nhưng chưa đóng lại.');
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

function tokenizeSql(stmt) {
  const tokens = [];
  let i = 0;
  while (i < stmt.length) {
    const ch = stmt[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === "'") {
      let val = '';
      i += 1;
      let closed = false;
      while (i < stmt.length) {
        if (stmt[i] === "'") {
          if (stmt[i + 1] === "'") {
            val += "'";
            i += 2;
            continue;
          }
          closed = true;
          i += 1;
          break;
        }
        val += stmt[i];
        i += 1;
      }
      if (!closed) throw new Error('Thiếu dấu nháy đơn (\') đóng chuỗi văn bản.');
      tokens.push({ type: 'string', value: val });
      continue;
    }
    if (ch === '"' || ch === '`') {
      const quote = ch;
      let val = '';
      i += 1;
      while (i < stmt.length && stmt[i] !== quote) {
        val += stmt[i];
        i += 1;
      }
      i += 1;
      tokens.push({ type: 'ident', value: val });
      continue;
    }
    const two = stmt.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '<>' || two === '!=') {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }
    if ('(),*=<>+-'.includes(ch)) {
      if (ch === '-' && /[0-9]/.test(stmt[i + 1] || '')) {
        let numStr = '-';
        i += 1;
        while (i < stmt.length && /[0-9.]/.test(stmt[i])) {
          numStr += stmt[i];
          i += 1;
        }
        tokens.push({ type: 'number', value: Number(numStr) });
        continue;
      }
      tokens.push({ type: ch === ',' || ch === '(' || ch === ')' ? 'punct' : 'op', value: ch });
      i += 1;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let numStr = '';
      while (i < stmt.length && /[0-9.]/.test(stmt[i])) {
        numStr += stmt[i];
        i += 1;
      }
      tokens.push({ type: 'number', value: Number(numStr) });
      continue;
    }
    if (/[A-Za-z_\u00C0-\u1EF9]/.test(ch)) {
      let ident = '';
      while (i < stmt.length && /[A-Za-z0-9_.\u00C0-\u1EF9]/.test(stmt[i])) {
        ident += stmt[i];
        i += 1;
      }
      tokens.push({ type: 'ident', value: ident, upper: ident.toUpperCase() });
      continue;
    }
    throw new Error(`Ký tự không hợp lệ trong câu lệnh SQL: "${ch}".`);
  }
  return tokens;
}

function splitTopLevelComma(tokens) {
  const groups = [];
  let cur = [];
  let depth = 0;
  tokens.forEach((tk) => {
    if (tk.type === 'punct' && tk.value === '(') depth += 1;
    else if (tk.type === 'punct' && tk.value === ')') depth = Math.max(0, depth - 1);
    if (tk.type === 'punct' && tk.value === ',' && depth === 0) {
      groups.push(cur);
      cur = [];
    } else {
      cur.push(tk);
    }
  });
  if (cur.length > 0) groups.push(cur);
  return groups;
}

function findMatchingParen(tokens, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < tokens.length; i += 1) {
    if (tokens[i].type === 'punct' && tokens[i].value === '(') depth += 1;
    else if (tokens[i].type === 'punct' && tokens[i].value === ')') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  throw new Error('Thiếu dấu ngoặc đóng ")" trong câu lệnh SQL.');
}

function findTable(db, rawName) {
  const target = String(rawName || '').trim().toLowerCase();
  for (const [key, tbl] of db.tables.entries()) {
    if (key.toLowerCase() === target) return tbl;
  }
  return null;
}

function findColumnMeta(tbl, colName) {
  const target = String(colName || '').trim().toLowerCase();
  return tbl.columns.find((c) => c.name.toLowerCase() === target) || null;
}

function parseLiteralToken(tk) {
  if (!tk) throw new Error('Thiếu giá trị.');
  if (tk.type === 'string' || tk.type === 'number') return tk.value;
  if (tk.type === 'ident') {
    if (tk.upper === 'NULL') return null;
    if (tk.upper === 'TRUE') return true;
    if (tk.upper === 'FALSE') return false;
    throw new Error(`Giá trị chữ "${tk.value}" cần đặt trong dấu nháy đơn, ví dụ: '${tk.value}'.`);
  }
  throw new Error(`Không đọc được giá trị "${tk.value}".`);
}

function resolveRowField(rowContext, ident) {
  const raw = String(ident || '').trim();
  if (!raw) return { found: false, value: undefined };
  const lower = raw.toLowerCase();

  if (lower.includes('.')) {
    const [prefix, col] = lower.split('.');
    const scoped = rowContext.byAlias[prefix];
    if (!scoped) {
      throw new Error(`Không tìm thấy bảng hoặc bí danh "${raw.split('.')[0]}".`);
    }
    const matchedKey = Object.keys(scoped).find((k) => k.toLowerCase() === col);
    if (!matchedKey) {
      return { found: false, value: undefined };
    }
    return { found: true, value: scoped[matchedKey] };
  }

  const matchedKey = Object.keys(rowContext.flat).find((k) => k.toLowerCase() === lower);
  if (!matchedKey) {
    return { found: false, value: undefined };
  }
  return { found: true, value: rowContext.flat[matchedKey] };
}

function compareValues(left, op, right) {
  if (left === null || left === undefined || right === null || right === undefined) {
    if (op === '!=' || op === '<>') return left !== right;
    return false;
  }
  const numL = typeof left === 'number' ? left : (typeof left === 'string' && left.trim() !== '' && !Number.isNaN(Number(left)) ? Number(left) : null);
  const numR = typeof right === 'number' ? right : (typeof right === 'string' && right.trim() !== '' && !Number.isNaN(Number(right)) ? Number(right) : null);
  const a = numL !== null && numR !== null ? numL : String(left).toLowerCase();
  const b = numL !== null && numR !== null ? numR : String(right).toLowerCase();

  if (op === '=') return a === b;
  if (op === '!=' || op === '<>') return a !== b;
  if (op === '>') return a > b;
  if (op === '<') return a < b;
  if (op === '>=') return a >= b;
  if (op === '<=') return a <= b;
  if (op === 'LIKE') {
    const escaped = String(right).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
    return new RegExp(`^${escaped}$`, 'i').test(String(left));
  }
  return false;
}

function evaluateConditionTokens(tokens, rowContext) {
  if (!tokens || tokens.length === 0) return true;
  let pos = 0;

  const peek = () => tokens[pos] || null;
  const consume = () => {
    const tk = tokens[pos];
    pos += 1;
    return tk;
  };

  const resolveOperand = (tk) => {
    if (!tk) throw new Error('Thiếu giá trị hoặc tên cột trong điều kiện.');
    if (tk.type === 'string' || tk.type === 'number') return tk.value;
    if (tk.type === 'ident') {
      if (tk.upper === 'NULL') return null;
      if (tk.upper === 'TRUE') return true;
      if (tk.upper === 'FALSE') return false;
      const resolved = resolveRowField(rowContext, tk.value);
      if (resolved.found) return resolved.value;
      const validCols = Object.keys(rowContext.flat).join(', ');
      throw new Error(
        `Không tìm thấy cột "${tk.value}" (các cột hiện có: ${validCols}). Nếu "${tk.value}" là giá trị chữ, hãy bọc nháy đơn: '${tk.value}'.`
      );
    }
    throw new Error(`Cú pháp không hợp lệ gần "${tk.value}".`);
  };

  function parseOr() {
    let val = parseAnd();
    while (peek() && peek().type === 'ident' && peek().upper === 'OR') {
      consume();
      const rhs = parseAnd();
      val = Boolean(val || rhs);
    }
    return val;
  }

  function parseAnd() {
    let val = parseNot();
    while (peek() && peek().type === 'ident' && peek().upper === 'AND') {
      consume();
      const rhs = parseNot();
      val = Boolean(val && rhs);
    }
    return val;
  }

  function parseNot() {
    if (peek() && peek().type === 'ident' && peek().upper === 'NOT') {
      consume();
      return !parseNot();
    }
    return parseComparison();
  }

  function parseComparison() {
    const tk = peek();
    if (!tk) throw new Error('Điều kiện WHERE chưa hoàn chỉnh.');
    if (tk.type === 'punct' && tk.value === '(') {
      consume();
      const inner = parseOr();
      const close = consume();
      if (!close || close.value !== ')') throw new Error('Thiếu dấu ngoặc đóng ")" trong điều kiện.');
      return inner;
    }

    const leftVal = resolveOperand(consume());
    const opTk = peek();
    if (!opTk) throw new Error('Thiếu phép so sánh (=, >=, <, LIKE...) trong điều kiện.');

    if (opTk.type === 'ident' && opTk.upper === 'IS') {
      consume();
      let isNot = false;
      if (peek() && peek().type === 'ident' && peek().upper === 'NOT') {
        consume();
        isNot = true;
      }
      const nullTk = consume();
      if (!nullTk || nullTk.upper !== 'NULL') throw new Error('Sau IS phải là NULL hoặc NOT NULL.');
      const isNull = leftVal === null || leftVal === undefined;
      return isNot ? !isNull : isNull;
    }

    if (opTk.type === 'ident' && opTk.upper === 'IN') {
      consume();
      const open = consume();
      if (!open || open.value !== '(') throw new Error('Sau IN phải mở ngoặc "(...)".');
      const items = [];
      while (peek() && peek().value !== ')') {
        items.push(parseLiteralToken(consume()));
        if (peek() && peek().value === ',') consume();
      }
      const close = consume();
      if (!close || close.value !== ')') throw new Error('Thiếu dấu ngoặc đóng ")" sau danh sách IN.');
      return items.some((v) => compareValues(leftVal, '=', v));
    }

    if (opTk.type === 'ident' && opTk.upper === 'LIKE') {
      consume();
      const rightVal = resolveOperand(consume());
      return compareValues(leftVal, 'LIKE', rightVal);
    }

    if (opTk.type === 'op' && ['=', '!=', '<>', '>', '<', '>=', '<='].includes(opTk.value)) {
      consume();
      const rightVal = resolveOperand(consume());
      return compareValues(leftVal, opTk.value, rightVal);
    }

    throw new Error(`Không hỗ trợ phép toán "${opTk.value}" trong điều kiện.`);
  }

  const out = parseOr();
  if (pos < tokens.length) {
    throw new Error(`Thừa hoặc sai cú pháp gần "${tokens[pos].value}" trong điều kiện.`);
  }
  return out;
}

function buildRowContext(aliasEntries) {
  const byAlias = {};
  const flat = {};
  aliasEntries.forEach(({ alias, tableName, row }) => {
    const safeRow = row || {};
    if (alias) byAlias[alias.toLowerCase()] = safeRow;
    if (tableName) byAlias[tableName.toLowerCase()] = safeRow;
    Object.keys(safeRow).forEach((col) => {
      if (!(col in flat)) flat[col] = safeRow[col];
    });
  });
  return { byAlias, flat };
}

function executeCreateTable(db, tokens) {
  let idx = 2;
  let ifNotExists = false;
  if (tokens[idx]?.upper === 'IF' && tokens[idx + 1]?.upper === 'NOT' && tokens[idx + 2]?.upper === 'EXISTS') {
    ifNotExists = true;
    idx += 3;
  }
  const nameTk = tokens[idx];
  if (!nameTk || nameTk.type !== 'ident') throw new Error('Thiếu tên bảng sau CREATE TABLE.');
  const tableName = nameTk.value;
  if (findTable(db, tableName)) {
    if (ifNotExists) return { statementType: 'CREATE_TABLE', columns: [], rows: [], affectedRows: 0, message: `Bảng ${tableName} đã tồn tại.` };
    throw new Error(`Bảng "${tableName}" đã tồn tại.`);
  }

  const openIdx = idx + 1;
  if (!tokens[openIdx] || tokens[openIdx].value !== '(') {
    throw new Error('Sau tên bảng phải mở ngoặc "(...)" để khai báo các cột.');
  }
  const closeIdx = findMatchingParen(tokens, openIdx);
  const bodyTokens = tokens.slice(openIdx + 1, closeIdx);
  const parts = splitTopLevelComma(bodyTokens);
  const columns = [];
  const tablePkCols = new Set();

  parts.forEach((part) => {
    if (part.length === 0) return;
    if (part[0].upper === 'PRIMARY' && part[1]?.upper === 'KEY') {
      const pkOpen = part.findIndex((t) => t.value === '(');
      const pkClose = pkOpen >= 0 ? findMatchingParen(part, pkOpen) : -1;
      if (pkOpen < 0 || pkClose < 0) throw new Error('Cú pháp PRIMARY KEY(ten_cot) chưa hợp lệ.');
      part.slice(pkOpen + 1, pkClose).forEach((t) => {
        if (t.type === 'ident') tablePkCols.add(t.value.toLowerCase());
      });
      return;
    }

    const colName = part[0].value;
    const colType = part[1] && part[1].type === 'ident' ? part[1].upper : 'TEXT';
    const upperJoined = part.map((t) => t.upper || t.value).join(' ');
    const isPk = /\bPRIMARY\s+KEY\b/.test(upperJoined);
    const isNotNull = isPk || /\bNOT\s+NULL\b/.test(upperJoined);
    columns.push({ name: colName, type: colType, primaryKey: isPk, notNull: isNotNull });
  });

  columns.forEach((c) => {
    if (tablePkCols.has(c.name.toLowerCase())) {
      c.primaryKey = true;
      c.notNull = true;
    }
  });

  if (columns.length === 0) throw new Error('Bảng mới cần ít nhất 1 cột.');
  db.tables.set(tableName, { name: tableName, columns, rows: [] });
  return {
    statementType: 'CREATE_TABLE',
    columns: [],
    rows: [],
    affectedRows: 0,
    message: `Đã tạo bảng ${tableName} (${columns.map((c) => c.name).join(', ')}).`
  };
}

function executeInsert(db, tokens) {
  if (tokens[1]?.upper !== 'INTO') throw new Error('Thiếu từ khóa INTO sau INSERT (đúng: INSERT INTO tên_bảng ...).');
  const tblTk = tokens[2];
  if (!tblTk || tblTk.type !== 'ident') throw new Error('Thiếu tên bảng sau INSERT INTO.');
  const tbl = findTable(db, tblTk.value);
  if (!tbl) throw new Error(`Không tìm thấy bảng "${tblTk.value}".`);

  let idx = 3;
  let targetCols = tbl.columns.map((c) => c.name);
  if (tokens[idx]?.value === '(') {
    const closeIdx = findMatchingParen(tokens, idx);
    const colTokens = tokens.slice(idx + 1, closeIdx);
    const colGroups = splitTopLevelComma(colTokens);
    targetCols = colGroups.map((g) => {
      if (g.length !== 1 || g[0].type !== 'ident') throw new Error('Danh sách cột trong INSERT INTO (...) chưa hợp lệ.');
      const meta = findColumnMeta(tbl, g[0].value);
      if (!meta) {
        throw new Error(`Bảng "${tbl.name}" không có cột "${g[0].value}" (cột hợp lệ: ${tbl.columns.map((c) => c.name).join(', ')}).`);
      }
      return meta.name;
    });
    idx = closeIdx + 1;
  }

  if (tokens[idx]?.upper !== 'VALUES') {
    throw new Error('Thiếu từ khóa VALUES trong câu lệnh INSERT INTO.');
  }
  idx += 1;

  const valueGroups = splitTopLevelComma(tokens.slice(idx));
  if (valueGroups.length === 0) throw new Error('Thiếu dữ liệu sau VALUES (...).');

  let inserted = 0;
  valueGroups.forEach((grp) => {
    if (grp[0]?.value !== '(' || grp[grp.length - 1]?.value !== ')') {
      throw new Error('Mỗi dòng giá trị sau VALUES phải nằm trong cặp ngoặc "(...)".');
    }
    const vals = splitTopLevelComma(grp.slice(1, grp.length - 1));
    if (vals.length !== targetCols.length) {
      throw new Error(`Số giá trị (${vals.length}) không khớp số cột (${targetCols.length}: ${targetCols.join(', ')}).`);
    }

    const row = {};
    tbl.columns.forEach((c) => {
      row[c.name] = null;
    });
    targetCols.forEach((colName, i) => {
      if (vals[i].length !== 1) throw new Error(`Giá trị tại cột "${colName}" chưa hợp lệ.`);
      row[colName] = parseLiteralToken(vals[i][0]);
    });

    tbl.columns.forEach((c) => {
      const val = row[c.name];
      if (c.notNull && (val === null || val === undefined || String(val).trim() === '')) {
        throw new Error(`Cột "${c.name}" không được để trống (NULL).`);
      }
      if (c.primaryKey) {
        const dup = tbl.rows.some((r) => String(r[c.name]) === String(val));
        if (dup) {
          throw new Error(`Lỗi trùng Khóa chính (PRIMARY KEY): giá trị "${val}" đã tồn tại ở cột "${c.name}" của bảng "${tbl.name}".`);
        }
      }
    });

    tbl.rows.push(row);
    inserted += 1;
  });

  return {
    statementType: 'INSERT',
    columns: tbl.columns.map((c) => c.name),
    rows: tbl.rows.map((r) => tbl.columns.map((c) => r[c.name])),
    affectedRows: inserted,
    message: `Đã thêm ${inserted} dòng mới vào bảng ${tbl.name}.`
  };
}

function executeSelect(db, tokens) {
  let idx = 1;
  let distinct = false;
  if (tokens[idx]?.upper === 'DISTINCT') {
    distinct = true;
    idx += 1;
  }

  let fromIdx = -1;
  let depth = 0;
  for (let i = idx; i < tokens.length; i += 1) {
    if (tokens[i].value === '(') depth += 1;
    else if (tokens[i].value === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0 && tokens[i].type === 'ident' && tokens[i].upper === 'FROM') {
      fromIdx = i;
      break;
    }
  }
  if (fromIdx < 0) throw new Error('Thiếu từ khóa FROM trong câu lệnh SELECT (ví dụ: SELECT * FROM SinhVien).');

  const selectTokens = tokens.slice(idx, fromIdx);
  if (selectTokens.length === 0) throw new Error('Thiếu danh sách cột sau từ khóa SELECT.');
  const selectParts = splitTopLevelComma(selectTokens);

  let cur = fromIdx + 1;
  const baseTblTk = tokens[cur];
  if (!baseTblTk || baseTblTk.type !== 'ident') throw new Error('Thiếu tên bảng sau từ khóa FROM.');
  const baseTbl = findTable(db, baseTblTk.value);
  if (!baseTbl) {
    const names = Array.from(db.tables.keys()).join(', ') || '(chưa có bảng)';
    throw new Error(`Không tìm thấy bảng "${baseTblTk.value}" (bảng hiện có: ${names}).`);
  }
  cur += 1;

  const stopKeywords = new Set(['INNER', 'LEFT', 'RIGHT', 'JOIN', 'WHERE', 'ORDER', 'LIMIT', 'GROUP']);
  let baseAlias = baseTbl.name;
  if (tokens[cur]?.upper === 'AS') {
    cur += 1;
    if (!tokens[cur] || tokens[cur].type !== 'ident') throw new Error('Thiếu tên bí danh sau AS.');
    baseAlias = tokens[cur].value;
    cur += 1;
  } else if (tokens[cur]?.type === 'ident' && !stopKeywords.has(tokens[cur].upper)) {
    baseAlias = tokens[cur].value;
    cur += 1;
  }

  let combinedRows = baseTbl.rows.map((r) => [
    { alias: baseAlias, tableName: baseTbl.name, row: r }
  ]);
  const tableSources = [{ alias: baseAlias, table: baseTbl }];

  while (cur < tokens.length && (tokens[cur].upper === 'INNER' || tokens[cur].upper === 'LEFT' || tokens[cur].upper === 'JOIN')) {
    let joinType = 'INNER';
    if (tokens[cur].upper === 'LEFT') {
      joinType = 'LEFT';
      cur += 1;
    } else if (tokens[cur].upper === 'INNER') {
      cur += 1;
    }
    if (tokens[cur]?.upper !== 'JOIN') throw new Error('Thiếu từ khóa JOIN.');
    cur += 1;

    const joinTblTk = tokens[cur];
    if (!joinTblTk || joinTblTk.type !== 'ident') throw new Error('Thiếu tên bảng sau JOIN.');
    const joinTbl = findTable(db, joinTblTk.value);
    if (!joinTbl) throw new Error(`Không tìm thấy bảng "${joinTblTk.value}" để JOIN.`);
    cur += 1;

    let joinAlias = joinTbl.name;
    if (tokens[cur]?.upper === 'AS') {
      cur += 1;
      joinAlias = tokens[cur]?.value || joinAlias;
      cur += 1;
    } else if (tokens[cur]?.type === 'ident' && tokens[cur].upper !== 'ON') {
      joinAlias = tokens[cur].value;
      cur += 1;
    }

    if (tokens[cur]?.upper !== 'ON') throw new Error(`Thiếu điều kiện ON khi JOIN bảng "${joinTbl.name}".`);
    cur += 1;
    const onStart = cur;
    let onDepth = 0;
    while (cur < tokens.length) {
      if (tokens[cur].value === '(') onDepth += 1;
      else if (tokens[cur].value === ')') onDepth = Math.max(0, onDepth - 1);
      else if (onDepth === 0 && ['INNER', 'LEFT', 'JOIN', 'WHERE', 'ORDER', 'LIMIT'].includes(tokens[cur].upper)) break;
      cur += 1;
    }
    const onTokens = tokens.slice(onStart, cur);
    if (onTokens.length === 0) throw new Error('Thiếu điều kiện liên kết sau từ khóa ON.');

    const nextRows = [];
    combinedRows.forEach((entries) => {
      let matchedAny = false;
      joinTbl.rows.forEach((jr) => {
        const candidate = [...entries, { alias: joinAlias, tableName: joinTbl.name, row: jr }];
        const ctx = buildRowContext(candidate);
        if (evaluateConditionTokens(onTokens, ctx)) {
          matchedAny = true;
          nextRows.push(candidate);
        }
      });
      if (!matchedAny && joinType === 'LEFT') {
        const nullRow = {};
        joinTbl.columns.forEach((c) => {
          nullRow[c.name] = null;
        });
        nextRows.push([...entries, { alias: joinAlias, tableName: joinTbl.name, row: nullRow }]);
      }
    });
    combinedRows = nextRows;
    tableSources.push({ alias: joinAlias, table: joinTbl });
  }

  let whereTokens = [];
  if (tokens[cur]?.upper === 'WHERE') {
    cur += 1;
    const wStart = cur;
    let wDepth = 0;
    while (cur < tokens.length) {
      if (tokens[cur].value === '(') wDepth += 1;
      else if (tokens[cur].value === ')') wDepth = Math.max(0, wDepth - 1);
      else if (wDepth === 0 && ['ORDER', 'LIMIT'].includes(tokens[cur].upper)) break;
      cur += 1;
    }
    whereTokens = tokens.slice(wStart, cur);
  }

  if (whereTokens.length > 0) {
    combinedRows = combinedRows.filter((entries) => evaluateConditionTokens(whereTokens, buildRowContext(entries)));
  }

  let orderSpecs = [];
  if (tokens[cur]?.upper === 'ORDER') {
    if (tokens[cur + 1]?.upper !== 'BY') throw new Error('Sau ORDER phải là từ khóa BY (ORDER BY cột ASC|DESC).');
    cur += 2;
    const oStart = cur;
    while (cur < tokens.length && tokens[cur].upper !== 'LIMIT') cur += 1;
    const orderParts = splitTopLevelComma(tokens.slice(oStart, cur));
    orderSpecs = orderParts.map((part) => {
      if (!part[0] || part[0].type !== 'ident') throw new Error('Thiếu tên cột trong ORDER BY.');
      const dir = part[1]?.upper === 'DESC' ? 'DESC' : 'ASC';
      return { col: part[0].value, dir };
    });
  }

  let limitCount = null;
  if (tokens[cur]?.upper === 'LIMIT') {
    cur += 1;
    const limTk = tokens[cur];
    if (!limTk || limTk.type !== 'number') throw new Error('Sau LIMIT phải là một số nguyên dương.');
    limitCount = Math.max(0, Math.floor(limTk.value));
    cur += 1;
  }

  if (cur < tokens.length) {
    throw new Error(`Thừa hoặc sai vị trí từ khóa "${tokens[cur].value}" trong câu lệnh SELECT.`);
  }

  if (orderSpecs.length > 0) {
    combinedRows.sort((aEntries, bEntries) => {
      const ctxA = buildRowContext(aEntries);
      const ctxB = buildRowContext(bEntries);
      for (const spec of orderSpecs) {
        const resA = resolveRowField(ctxA, spec.col);
        const resB = resolveRowField(ctxB, spec.col);
        if (!resA.found) throw new Error(`Không tìm thấy cột "${spec.col}" trong ORDER BY.`);
        const va = resA.value;
        const vb = resB.value;
        if (va === vb) continue;
        if (va === null || va === undefined) return 1;
        if (vb === null || vb === undefined) return -1;
        const cmp = typeof va === 'number' && typeof vb === 'number'
          ? va - vb
          : String(va).localeCompare(String(vb), 'vi');
        return spec.dir === 'DESC' ? -cmp : cmp;
      }
      return 0;
    });
  }

  const isAggregateCount =
    selectParts.length === 1 &&
    selectParts[0][0]?.upper === 'COUNT' &&
    selectParts[0][1]?.value === '(';

  if (isAggregateCount) {
    const part = selectParts[0];
    const asIdx = part.findIndex((t) => t.upper === 'AS');
    const outCol = asIdx >= 0 && part[asIdx + 1] ? part[asIdx + 1].value : 'so_luong';
    return {
      statementType: 'SELECT',
      columns: [outCol],
      rows: [[combinedRows.length]],
      affectedRows: 0,
      message: `Truy vấn thành công: ${combinedRows.length} dòng.`
    };
  }

  const outColsMeta = [];
  selectParts.forEach((part) => {
    if (part.length === 1 && part[0].value === '*') {
      tableSources.forEach((src) => {
        src.table.columns.forEach((c) => {
          outColsMeta.push({ label: c.name, ref: `${src.alias}.${c.name}` });
        });
      });
      return;
    }
    const asIdx = part.findIndex((t) => t.upper === 'AS');
    const colExprTk = part[0];
    if (!colExprTk || colExprTk.type !== 'ident') {
      throw new Error(`Biểu thức cột "${part.map((p) => p.value).join(' ')}" chưa hợp lệ.`);
    }
    const rawRef = colExprTk.value;
    if (rawRef.endsWith('.*')) {
      const prefix = rawRef.slice(0, -2).toLowerCase();
      const src = tableSources.find((s) => s.alias.toLowerCase() === prefix || s.table.name.toLowerCase() === prefix);
      if (!src) throw new Error(`Không tìm thấy bảng "${prefix}" cho "${rawRef}".`);
      src.table.columns.forEach((c) => outColsMeta.push({ label: c.name, ref: `${src.alias}.${c.name}` }));
      return;
    }
    const defaultLabel = rawRef.includes('.') ? rawRef.split('.').pop() : rawRef;
    const label = asIdx >= 0 && part[asIdx + 1] ? part[asIdx + 1].value : defaultLabel;
    outColsMeta.push({ label, ref: rawRef });
  });

  if (combinedRows.length === 0) {
    const sampleCtx = buildRowContext(
      tableSources.map((s) => ({
        alias: s.alias,
        tableName: s.table.name,
        row: Object.fromEntries(s.table.columns.map((c) => [c.name, null]))
      }))
    );
    outColsMeta.forEach((colMeta) => {
      const check = resolveRowField(sampleCtx, colMeta.ref);
      if (!check.found) {
        const valid = Object.keys(sampleCtx.flat).join(', ');
        throw new Error(`Không tìm thấy cột "${colMeta.ref}" (các cột hợp lệ: ${valid}).`);
      }
    });
  }

  let rows = combinedRows.map((entries) => {
    const ctx = buildRowContext(entries);
    return outColsMeta.map((colMeta) => {
      const res = resolveRowField(ctx, colMeta.ref);
      if (!res.found) {
        const valid = Object.keys(ctx.flat).join(', ');
        throw new Error(`Không tìm thấy cột "${colMeta.ref}" (các cột hợp lệ: ${valid}).`);
      }
      return res.value;
    });
  });

  if (distinct) {
    const seen = new Set();
    rows = rows.filter((r) => {
      const sig = JSON.stringify(r);
      if (seen.has(sig)) return false;
      seen.add(sig);
      return true;
    });
  }

  if (limitCount !== null) {
    rows = rows.slice(0, limitCount);
  }

  return {
    statementType: 'SELECT',
    columns: outColsMeta.map((c) => c.label),
    rows,
    affectedRows: 0,
    message: `Trả về ${rows.length} dòng kết quả.`
  };
}

function executeUpdate(db, tokens) {
  const tblTk = tokens[1];
  if (!tblTk || tblTk.type !== 'ident') throw new Error('Thiếu tên bảng sau UPDATE.');
  const tbl = findTable(db, tblTk.value);
  if (!tbl) throw new Error(`Không tìm thấy bảng "${tblTk.value}".`);
  if (tokens[2]?.upper !== 'SET') throw new Error('Thiếu từ khóa SET trong câu lệnh UPDATE.');

  let cur = 3;
  const setStart = cur;
  while (cur < tokens.length && tokens[cur].upper !== 'WHERE') cur += 1;
  const assignGroups = splitTopLevelComma(tokens.slice(setStart, cur));
  const assignments = assignGroups.map((g) => {
    if (g.length < 3 || g[1].value !== '=') throw new Error('Cú pháp gán trong SET phải là cột = giá_trị.');
    const meta = findColumnMeta(tbl, g[0].value);
    if (!meta) throw new Error(`Bảng "${tbl.name}" không có cột "${g[0].value}".`);
    return { col: meta.name, val: parseLiteralToken(g[2]) };
  });

  const whereTokens = tokens[cur]?.upper === 'WHERE' ? tokens.slice(cur + 1) : [];
  let updated = 0;
  tbl.rows.forEach((row) => {
    const ctx = buildRowContext([{ alias: tbl.name, tableName: tbl.name, row }]);
    if (whereTokens.length === 0 || evaluateConditionTokens(whereTokens, ctx)) {
      assignments.forEach((a) => {
        row[a.col] = a.val;
      });
      updated += 1;
    }
  });

  return {
    statementType: 'UPDATE',
    columns: tbl.columns.map((c) => c.name),
    rows: tbl.rows.map((r) => tbl.columns.map((c) => r[c.name])),
    affectedRows: updated,
    message: `Đã cập nhật ${updated} dòng trong bảng ${tbl.name}.`
  };
}

function executeDelete(db, tokens) {
  if (tokens[1]?.upper !== 'FROM') throw new Error('Thiếu từ khóa FROM sau DELETE (đúng: DELETE FROM tên_bảng ...).');
  const tblTk = tokens[2];
  if (!tblTk || tblTk.type !== 'ident') throw new Error('Thiếu tên bảng sau DELETE FROM.');
  const tbl = findTable(db, tblTk.value);
  if (!tbl) throw new Error(`Không tìm thấy bảng "${tblTk.value}".`);

  const whereTokens = tokens[3]?.upper === 'WHERE' ? tokens.slice(4) : [];
  const before = tbl.rows.length;
  tbl.rows = tbl.rows.filter((row) => {
    if (whereTokens.length === 0) return false;
    const ctx = buildRowContext([{ alias: tbl.name, tableName: tbl.name, row }]);
    return !evaluateConditionTokens(whereTokens, ctx);
  });
  const deleted = before - tbl.rows.length;

  return {
    statementType: 'DELETE',
    columns: tbl.columns.map((c) => c.name),
    rows: tbl.rows.map((r) => tbl.columns.map((c) => r[c.name])),
    affectedRows: deleted,
    message: `Đã xóa ${deleted} dòng khỏi bảng ${tbl.name}.`
  };
}

function executeSingleStatement(db, stmt) {
  const tokens = tokenizeSql(stmt);
  if (tokens.length === 0) return null;
  const cmd = tokens[0].upper;
  if (cmd === 'CREATE' && tokens[1]?.upper === 'TABLE') return executeCreateTable(db, tokens);
  if (cmd === 'INSERT') return executeInsert(db, tokens);
  if (cmd === 'SELECT') return executeSelect(db, tokens);
  if (cmd === 'UPDATE') return executeUpdate(db, tokens);
  if (cmd === 'DELETE') return executeDelete(db, tokens);
  if (['WHERE', 'AND', 'OR', 'ORDER', 'LIMIT', 'INNER', 'LEFT', 'JOIN'].includes(cmd)) {
    throw new Error(`Bạn đang đặt dấu ";" trước mệnh đề "${tokens[0].value}". Hãy xóa dấu ";" phía trên để nối tiếp vào câu lệnh.`);
  }
  throw new Error(`Chưa hỗ trợ câu lệnh "${tokens[0].value}". Hãy dùng CREATE TABLE, INSERT INTO, SELECT, UPDATE hoặc DELETE.`);
}

function snapshotTables(db) {
  const out = [];
  for (const tbl of db.tables.values()) {
    out.push({
      name: tbl.name,
      primaryKey: tbl.columns.filter((c) => c.primaryKey).map((c) => c.name),
      columns: tbl.columns.map((c) => ({ ...c })),
      rows: tbl.rows.map((r) => ({ ...r }))
    });
  }
  return out;
}

/**
 * Chạy một phiên SQL độc lập trên dữ liệu khởi tạo `seedSql` + mã của người học `userSql`
 * @param {string} seedSql
 * @param {string} userSql
 */
export function runSqlSession(seedSql = '', userSql = '') {
  const db = { tables: new Map() };

  try {
    const seedStatements = stripCommentsAndSplitStatements(seedSql);
    seedStatements.forEach((s) => executeSingleStatement(db, s));
  } catch (err) {
    return {
      ok: false,
      error: `Lỗi dữ liệu mẫu (seed): ${err?.message || err}`,
      columns: [],
      rows: [],
      affectedRows: 0,
      message: '',
      statementType: '',
      tables: snapshotTables(db)
    };
  }

  let lastResult = null;
  try {
    const userStatements = stripCommentsAndSplitStatements(userSql);
    if (userStatements.length === 0) {
      return {
        ok: false,
        error: 'Bạn chưa nhập câu lệnh SQL nào. Hãy gõ lệnh hoặc dùng nút Chèn nhanh rồi bấm Chạy SQL.',
        columns: [],
        rows: [],
        affectedRows: 0,
        message: '',
        statementType: '',
        tables: snapshotTables(db)
      };
    }
    userStatements.forEach((s) => {
      const res = executeSingleStatement(db, s);
      if (res) lastResult = res;
    });
  } catch (err) {
    return {
      ok: false,
      error: err?.message || 'Lỗi cú pháp SQL.',
      columns: [],
      rows: [],
      affectedRows: 0,
      message: '',
      statementType: '',
      tables: snapshotTables(db)
    };
  }

  return {
    ok: true,
    error: '',
    columns: lastResult?.columns || [],
    rows: lastResult?.rows || [],
    affectedRows: lastResult?.affectedRows || 0,
    message: lastResult?.message || 'Thực thi SQL thành công.',
    statementType: lastResult?.statementType || '',
    tables: snapshotTables(db)
  };
}

function normalizeCell(val) {
  if (val === null || val === undefined) return 'null';
  if (typeof val === 'number') return String(val);
  const str = String(val).trim();
  if (str !== '' && !Number.isNaN(Number(str))) return String(Number(str));
  return str.toLowerCase();
}

function compareResultSets(actual, expected, orderSensitive = false) {
  const actCols = (actual.columns || []).map((c) => String(c).trim().toLowerCase());
  const expCols = (expected.columns || []).map((c) => String(c).trim().toLowerCase());
  if (actCols.length !== expCols.length || actCols.some((c, i) => c !== expCols[i])) {
    return {
      passed: false,
      detail: `Cột chưa khớp (đang có: ${actual.columns.join(', ') || 'trống'}; cần: ${expected.columns.join(', ')})`
    };
  }

  const actRows = (actual.rows || []).map((r) => r.map(normalizeCell));
  const expRows = (expected.rows || []).map((r) => r.map(normalizeCell));
  if (actRows.length !== expRows.length) {
    return {
      passed: false,
      detail: `Số dòng chưa khớp (${actRows.length}/${expRows.length} dòng)`
    };
  }

  const sig = (r) => JSON.stringify(r);
  if (orderSensitive) {
    const mismatchIdx = actRows.findIndex((r, i) => sig(r) !== sig(expRows[i]));
    if (mismatchIdx >= 0) {
      return { passed: false, detail: `Thứ tự hoặc giá trị tại dòng ${mismatchIdx + 1} chưa khớp` };
    }
    return { passed: true, detail: `Khớp đúng ${expRows.length} dòng & thứ tự` };
  }

  const sortedAct = actRows.map(sig).sort();
  const sortedExp = expRows.map(sig).sort();
  const mismatch = sortedAct.some((s, i) => s !== sortedExp[i]);
  if (mismatch) {
    return { passed: false, detail: 'Giá trị các dòng trả về chưa khớp kết quả chuẩn' };
  }
  return { passed: true, detail: `Khớp đúng ${expRows.length} dòng kết quả` };
}

/**
 * Chấm điểm bài tập SQL dựa trên `expected_sql` và danh sách `test_cases`
 * @param {string} seedSql
 * @param {string} userSql
 * @param {Record<string, any>} config
 */
export function evaluateSqlChallenge(seedSql = '', userSql = '', config = {}) {
  const execResult = runSqlSession(seedSql, userSql);
  const rawCases = Array.isArray(config.test_cases)
    ? config.test_cases
    : (Array.isArray(config.testCases) ? config.testCases : []);

  const cases = rawCases.length > 0
    ? rawCases
    : (config.expected_sql || config.expectedSql
        ? [{
            type: 'result_match',
            expected_sql: config.expected_sql || config.expectedSql,
            order_sensitive: Boolean(config.order_sensitive || /\bORDER\s+BY\b/i.test(String(config.expected_sql || config.expectedSql || ''))),
            description: 'Kết quả truy vấn khớp với đáp án chuẩn'
          }]
        : [{ type: 'no_error', description: 'Câu lệnh SQL chạy thành công không lỗi' }]);

  const cleanSqlNoComments = String(userSql || '')
    .replace(/--[^\n]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ');

  const results = cases.map((tc) => {
    const desc = String(tc.description || tc.label || 'Kiểm tra SQL');
    const tcType = String(tc.type || 'result_match');

    if (tcType === 'no_error') {
      return {
        description: desc,
        passed: execResult.ok,
        detail: execResult.ok ? 'Hợp lệ' : execResult.error
      };
    }

    if (tcType === 'sql_contains') {
      const regex = new RegExp(String(tc.pattern || ''), 'i');
      const ok = regex.test(cleanSqlNoComments);
      return {
        description: desc,
        passed: ok,
        detail: ok ? 'Đã dùng đúng từ khóa' : `Thiếu từ khóa yêu cầu (${tc.hint || tc.pattern})`
      };
    }

    if (!execResult.ok) {
      return { description: desc, passed: false, detail: 'Chưa chạy được SQL' };
    }

    if (tcType === 'statement_type') {
      const expectedType = String(tc.expected || '').toUpperCase();
      const ok = execResult.statementType === expectedType;
      return {
        description: desc,
        passed: ok,
        detail: ok ? `Đúng loại lệnh ${expectedType}` : `Cần dùng lệnh ${expectedType}`
      };
    }

    if (tcType === 'columns_match') {
      const want = (Array.isArray(tc.columns) ? tc.columns : []).map((c) => String(c).toLowerCase());
      const got = (execResult.columns || []).map((c) => String(c).toLowerCase());
      const ok = want.length === got.length && want.every((c, i) => c === got[i]);
      return {
        description: desc,
        passed: ok,
        detail: ok ? `Đủ cột (${got.join(', ')})` : `Đang lấy: ${got.join(', ') || 'trống'}`
      };
    }

    if (tcType === 'min_rows') {
      const min = Number(tc.count) || 0;
      const ok = (execResult.rows || []).length >= min;
      return {
        description: desc,
        passed: ok,
        detail: `${execResult.rows.length} dòng (cần >= ${min})`
      };
    }

    if (tcType === 'exact_rows') {
      const exact = Number(tc.count) || 0;
      const ok = (execResult.rows || []).length === exact;
      return {
        description: desc,
        passed: ok,
        detail: `${execResult.rows.length} dòng (cần ${exact})`
      };
    }

    if (tcType === 'table_has_row') {
      const targetName = String(tc.table || '').toLowerCase();
      const tbl = (execResult.tables || []).find((t) => t.name.toLowerCase() === targetName);
      if (!tbl) {
        return { description: desc, passed: false, detail: `Không thấy bảng "${tc.table}"` };
      }
      const matchObj = tc.match && typeof tc.match === 'object' ? tc.match : {};
      const entries = Object.entries(matchObj);
      const found = tbl.rows.some((r) =>
        entries.every(([k, v]) => {
          const rKey = Object.keys(r).find((rk) => rk.toLowerCase() === k.toLowerCase());
          return rKey && normalizeCell(r[rKey]) === normalizeCell(v);
        })
      );
      return {
        description: desc,
        passed: found,
        detail: found ? `Đã có dữ liệu trong bảng ${tbl.name}` : `Chưa thấy dòng dữ liệu yêu cầu trong ${tbl.name}`
      };
    }

    if (tcType === 'result_match') {
      const expSql = String(tc.expected_sql || config.expected_sql || config.expectedSql || '');
      const expRes = runSqlSession(seedSql, expSql);
      if (!expRes.ok) {
        return { description: desc, passed: false, detail: 'Lỗi đáp án chuẩn' };
      }
      const cmp = compareResultSets(execResult, expRes, Boolean(tc.order_sensitive));
      return { description: desc, ...cmp };
    }

    return { description: desc, passed: false, detail: `Loại kiểm tra "${tcType}" chưa hỗ trợ` };
  });

  const allPassed = results.length > 0 && results.every((r) => r.passed);
  return { ok: execResult.ok, execResult, results, allPassed };
}
