/* ==========================================================================
   CSV Parser & Team-to-Unit Expander for «ТОПЬ»
   Supports RFC 4180 quotes, UTF-8 / BOM / Windows-1251, comma/semicolon/tab
   ========================================================================== */

(function (global) {
  'use strict';

  // Exact sample data from "2026-12-27 Воскреска 27 декабря.csv"
  const SAMPLE_CSV_NAME = '2026-12-27 Воскреска 27 декабря.csv';
  const SAMPLE_CSV_TEXT = `Название вашей команды/ваш позывной,Сколько игроков приедут на игру от вас?,"Вам потребуется аренда/покупка чего-либо? Есть привода, пиротехника, маски/повязки"
Эжевика,8,2 привода
Юрий Борода,1,Нет
Бес,1,Нет
Кузя,1,
ОМГ+ Бастард,3,
Борода,1,Нет
Обеликс и горыныч,2,
STYX,2,Net
Посейдон,0,нет
Сергеич,3,Нет
Одиночка/Шахид,1,"Хорошо было бы купить пиротехнику, думаю возьму гранат 4-5 шт."
Миандр,2,
Турик,1,Не потребуется 
Черт,1,Все есть
KRASS,1,Нет
Братство пива,2,
Зубенко,1,
Лысый ,1,Нет 
А,1,1
Кабочок ,1,понадобится пиротехника
Рояль,1,Нет
northob,2,нет
Бандиты / Гризли ,1,"Нет , всё своё"
Анд,1,Есть
Х.М.з,1,Нет`;

  /**
   * Decode ArrayBuffer automatically supporting UTF-8 (with or without BOM)
   * and falling back to Windows-1251 (standard Russian Excel CSV export).
   */
  function decodeFileBuffer(buffer) {
    const bytes = new Uint8Array(buffer);
    // Check UTF-8 BOM
    if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
      return new TextDecoder('utf-8').decode(bytes.subarray(3));
    }
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (_) {
      return new TextDecoder('windows-1251').decode(bytes);
    }
  }

  /**
   * Auto-detect delimiter (comma, semicolon, or tab) from the first line outside quotes.
   */
  function detectDelimiter(text) {
    const firstLine = (text.split(/\r?\n/).find((l) => l.trim().length > 0)) || '';
    const candidates = [',', ';', '\t'];
    let best = ',';
    let bestCount = -1;

    for (const delim of candidates) {
      let inQuotes = false;
      let count = 0;
      for (let i = 0; i < firstLine.length; i++) {
        const ch = firstLine[i];
        if (ch === '"') {
          inQuotes = !inQuotes;
        } else if (!inQuotes && ch === delim) {
          count++;
        }
      }
      if (count > bestCount) {
        bestCount = count;
        best = delim;
      }
    }
    return best;
  }

  /**
   * RFC 4180 compliant CSV parser handling multiline quoted fields & escaped quotes.
   */
  function parseRawCsv(text, delimiter) {
    const clean = text.replace(/^\uFEFF/, '');
    const delim = delimiter || detectDelimiter(clean);
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      const next = clean[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === delim) {
          row.push(field);
          field = '';
        } else if (ch === '\r' && next === '\n') {
          row.push(field);
          rows.push(row);
          row = [];
          field = '';
          i++;
        } else if (ch === '\n' || ch === '\r') {
          row.push(field);
          rows.push(row);
          row = [];
          field = '';
        } else {
          field += ch;
        }
      }
    }

    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
  }

  /**
   * Extract integer player count from a cell (e.g. "8", " 2 ", "3 чел.").
   */
  function parseCount(raw) {
    if (raw === undefined || raw === null) return 1;
    const trimmed = String(raw).trim();
    if (!trimmed) return 1;
    const match = trimmed.match(/-?\d+/);
    if (!match) return NaN;
    return parseInt(match[0], 10);
  }

  /**
   * Detect whether the first row is a header row.
   */
  function looksLikeHeader(row) {
    if (!row || row.length === 0) return false;
    const joined = row.join(' ').toLowerCase();
    if (
      joined.includes('команд') ||
      joined.includes('позывн') ||
      joined.includes('игрок') ||
      joined.includes('участник') ||
      joined.includes('сколько') ||
      joined.includes('кол-во') ||
      joined.includes('количество') ||
      joined.includes('name') ||
      joined.includes('team')
    ) {
      return true;
    }
    // If column 2 exists and has no digits at all, likely a header
    if (row.length >= 2 && Number.isNaN(parseCount(row[1]))) {
      return true;
    }
    return false;
  }

  /**
   * Find best columns for team name & player count.
   */
  function detectColumns(headerRow, sampleRows) {
    let nameIdx = 0;
    let countIdx = 1;

    if (headerRow) {
      const lower = headerRow.map((h) => h.toLowerCase());
      const foundName = lower.findIndex(
        (h) => h.includes('команд') || h.includes('позывн') || h.includes('имя') || h.includes('участник') || h.includes('name')
      );
      const foundCount = lower.findIndex(
        (h) => h.includes('сколько') || h.includes('игрок') || h.includes('кол') || h.includes('число') || h.includes('count') || h.includes('players')
      );
      if (foundName !== -1) nameIdx = foundName;
      if (foundCount !== -1 && foundCount !== nameIdx) countIdx = foundCount;
    } else if (sampleRows.length > 0 && sampleRows[0].length === 1) {
      // Single-column list of names (1 player each)
      countIdx = -1;
    }

    return { nameIdx, countIdx };
  }

  /**
   * Parse CSV text into structured teams + expanded individual units.
   */
  function parseParticipantsCsv(text) {
    const rows = parseRawCsv(text);
    if (rows.length === 0) {
      return { teams: [], units: [], skipped: [], totalRows: 0 };
    }

    const hasHeader = looksLikeHeader(rows[0]);
    const headerRow = hasHeader ? rows[0] : null;
    const dataRows = hasHeader ? rows.slice(1) : rows;
    const { nameIdx, countIdx } = detectColumns(headerRow, dataRows);

    const teams = [];
    const skipped = [];

    dataRows.forEach((row, idx) => {
      const rawName = (row[nameIdx] || '').trim().replace(/\s+/g, ' ');
      if (!rawName) return;

      let count = 1;
      if (countIdx >= 0 && countIdx < row.length) {
        const parsed = parseCount(row[countIdx]);
        count = Number.isNaN(parsed) ? 1 : parsed;
      }

      if (count <= 0) {
        skipped.push({ name: rawName, count: 0 });
        return;
      }

      const safeCount = Math.min(count, 500);
      teams.push({
        id: `team_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        name: rawName,
        count: safeCount,
      });
    });

    const units = expandTeamsToUnits(teams);
    return {
      teams,
      units,
      skipped,
      totalRows: dataRows.length,
    };
  }

  /**
   * Expand teams into individual wheel units.
   * If a team has 1 player -> "Позывной"
   * If a team has N > 1 players -> "Команда #1", "Команда #2", ..., "Команда #N"
   */
  function expandTeamsToUnits(teams) {
    const units = [];
    for (const team of teams) {
      if (!team || team.count <= 0) continue;
      if (team.count === 1) {
        units.push({
          id: `${team.id}_u1`,
          teamId: team.id,
          teamName: team.name,
          unitIndex: 1,
          teamSize: 1,
          label: team.name,
        });
      } else {
        for (let i = 1; i <= team.count; i++) {
          units.push({
            id: `${team.id}_u${i}`,
            teamId: team.id,
            teamName: team.name,
            unitIndex: i,
            teamSize: team.count,
            label: `${team.name} #${i}`,
          });
        }
      }
    }
    return units;
  }

  global.TopCsvParser = {
    SAMPLE_CSV_NAME,
    SAMPLE_CSV_TEXT,
    decodeFileBuffer,
    parseParticipantsCsv,
    expandTeamsToUnits,
  };
})(window);
