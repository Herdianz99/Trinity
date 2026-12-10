#!/usr/bin/env node
'use strict';

/**
 * Normalización masiva de nombres de clientes existentes en Trinity ERP
 *
 * Usa exactamente la misma regla que `apps/api/src/common/normalize-text.ts`:
 *   - Quita acentos/tildes y diéresis (á/é/í/ó/ú/ü -> A/E/I/O/U)
 *   - Conserva la letra Ñ
 *   - Colapsa espacios repetidos y recorta extremos
 *   - Convierte a MAYÚSCULAS
 *
 * Seguridad:
 *   - Por defecto corre en modo SIMULACIÓN (solo lectura, NO modifica la BD).
 *   - Con `--apply`, primero guarda respaldo JSON reversible en el servidor
 *     (`/root/backups/clientes-nombres-antes-<empresa>-<fecha>.json`) y luego
 *     actualiza únicamente `Customer.name` dentro de una transacción atómica.
 *   - Con `--restore <archivo.json>`, revierte los nombres desde un respaldo.
 *
 * Ejemplos:
 *   node scripts/normalizar-clientes.cjs --empresa chica
 *   node scripts/normalizar-clientes.cjs --empresa chica --apply
 *   node scripts/normalizar-clientes.cjs --empresa todas
 *   node scripts/normalizar-clientes.cjs --empresa chica --restore /root/backups/clientes-nombres-antes-chica-20261209-203500.json
 */

const { spawnSync } = require('child_process');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..');

// ── Catálogo de empresas Trinity (7 empresas del grupo; excluye agrotrac) ───
const EMPRESAS = {
  grande: {
    key: 'grande',
    label: 'Inversiones El Trébol (grande)',
    host: '134.209.164.59',
    dir: '/opt/Trinity',
  },
  mayor: {
    key: 'mayor',
    label: 'Trébol Mayorista',
    host: '134.209.164.59',
    dir: '/opt/Trinity-mayor',
  },
  chica: {
    key: 'chica',
    label: 'Ferretería El Trébol (chica)',
    host: '134.209.220.233',
    dir: '/opt/Trinity',
  },
  total: {
    key: 'total',
    label: 'Total Acarigua',
    host: '161.35.52.221',
    dir: '/opt/total',
  },
  totalturen: {
    key: 'totalturen',
    label: 'Total Turén',
    host: '161.35.52.221',
    dir: '/opt/totalturen',
  },
  aceros: {
    key: 'aceros',
    label: 'Aceros',
    host: '147.182.130.6',
    dir: '/opt/aceros',
  },
  acerosmayor: {
    key: 'acerosmayor',
    label: 'Aceros Mayorista',
    host: '147.182.130.6',
    dir: '/opt/acerosmayor',
  },
};

const ALIASES = {
  inversiones: 'grande',
  trebolmayor: 'mayor',
  eltrebol: 'chica',
  'total-acarigua': 'total',
  acarigua: 'total',
  turen: 'totalturen',
  'total-turen': 'totalturen',
};

// Exactamente la misma función que apps/api/src/common/normalize-text.ts
function normalizeCustomerName(raw) {
  return String(raw ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[ñÑ]/g, '\u0000')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u0000/g, 'Ñ')
    .toUpperCase();
}

function parseArgs(argv) {
  const opts = {
    empresa: null,
    apply: false,
    restore: null,
    local: false,
    limit: 25,
    help: false,
  };

  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--apply') opts.apply = true;
    else if (a === '--local') opts.local = true;
    else if (a === '--empresa' || a === '-e') opts.empresa = argv[++i];
    else if (a === '--restore') opts.restore = argv[++i];
    else if (a === '--limit') {
      const n = Number(argv[++i]);
      if (!Number.isInteger(n) || n < 0) throw new Error('Valor inválido para --limit');
      opts.limit = n;
    } else {
      throw new Error(`Argumento no reconocido: ${a}`);
    }
  }
  return opts;
}

function printHelp() {
  console.log(`
Normalización de nombres de clientes existentes en Trinity ERP

Uso:
  node scripts/normalizar-clientes.cjs --empresa <empresa[,empresa2]|todas> [--apply] [--limit 25]
  node scripts/normalizar-clientes.cjs --empresa <empresa> --restore <ruta-respaldo-en-servidor.json>

Empresas disponibles:
  chica, grande, mayor, total, totalturen, aceros, acerosmayor (o "todas" para las 7)

Opciones:
  --empresa, -e   Empresa(s) separadas por coma, o "todas"
  --apply         Aplica cambios en BD (crea respaldo JSON previo en /root/backups/)
  --restore       Revierte los nombres desde un archivo de respaldo JSON
  --limit <N>     Cantidad máxima de ejemplos antes/después a mostrar (default: 25)
  --local         Ejecuta contra la BD local configurada en apps/api/.env
  --help, -h      Muestra esta ayuda
`);
}

function resolveEmpresas(raw) {
  if (!raw) throw new Error('Debes indicar --empresa <nombre|todas>');
  const tokens = String(raw)
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (tokens.includes('todas') || tokens.includes('all')) {
    return Object.values(EMPRESAS);
  }

  const out = [];
  const seen = new Set();
  for (const t of tokens) {
    const key = ALIASES[t] || t;
    const emp = EMPRESAS[key];
    if (!emp) {
      throw new Error(`Empresa desconocida: "${t}". Válidas: ${Object.keys(EMPRESAS).join(', ')}, todas`);
    }
    if (!seen.has(emp.key)) {
      seen.add(emp.key);
      out.push(emp);
    }
  }
  return out;
}

// ── Script que corre en el servidor (o local) dentro de apps/api ─────────────
const REMOTE_RUNNER = `
const fs = require('fs');
const path = require('path');

// Cargar .env de apps/api
const envPath = path.join(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\\r?\\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    let v = trimmed.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (!process.env[k]) process.env[k] = v;
  }
}

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

function normalizeCustomerName(raw) {
  return String(raw ?? '')
    .trim()
    .replace(/\\s+/g, ' ')
    .replace(/[ñÑ]/g, '\\u0000')
    .normalize('NFD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .replace(/\\u0000/g, 'Ñ')
    .toUpperCase();
}

function classifyChange(before, after) {
  const flags = [];
  if (before !== before.trim() || /\\s{2,}/.test(before)) flags.push('espacios');
  const withoutEnye = before.replace(/[ñÑ]/g, '');
  if (withoutEnye !== withoutEnye.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '')) flags.push('tildes');
  if (before !== before.toUpperCase()) flags.push('minusculas');
  return flags;
}

function timestampStr() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + '-' +
    pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + 'Z';
}

async function main() {
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  const { mode, empresaKey, backupDir, restorePath, limit } = input;

  if (mode === 'restore') {
    if (!restorePath || !fs.existsSync(restorePath)) {
      throw new Error('Archivo de respaldo no encontrado: ' + restorePath);
    }
    const backup = JSON.parse(fs.readFileSync(restorePath, 'utf8'));
    const items = Array.isArray(backup.items) ? backup.items : [];
    if (items.length === 0) {
      console.log(JSON.stringify({ ok: true, mode: 'restore', restored: 0, restorePath }));
      return;
    }
    const ids = items.map((x) => String(x.id));
    const names = items.map((x) => String(x.name));
    const updated = await prisma.$transaction(async (tx) => {
      return tx.$executeRawUnsafe(
        'UPDATE "Customer" AS c SET "name" = v.old_name, "updatedAt" = NOW() FROM UNNEST($1::text[], $2::text[]) AS v(id, old_name) WHERE c.id = v.id',
        ids,
        names
      );
    });
    console.log(JSON.stringify({ ok: true, mode: 'restore', restored: Number(updated), restorePath }));
    return;
  }

  const customers = await prisma.customer.findMany({
    select: { id: true, code: true, name: true, rif: true, isDefault: true },
    orderBy: { createdAt: 'asc' },
  });

  const changes = [];
  const skippedEmpty = [];
  const stats = {
    total: customers.length,
    unchanged: 0,
    toChange: 0,
    withLowercase: 0,
    withAccents: 0,
    withExtraSpaces: 0,
    withEnyeKept: 0,
  };

  for (const c of customers) {
    const normalized = normalizeCustomerName(c.name);
    if (!normalized) {
      skippedEmpty.push({ id: c.id, code: c.code, name: c.name });
      continue;
    }
    if (normalized === c.name) {
      stats.unchanged++;
      continue;
    }
    const reasons = classifyChange(c.name, normalized);
    if (reasons.includes('minusculas')) stats.withLowercase++;
    if (reasons.includes('tildes')) stats.withAccents++;
    if (reasons.includes('espacios')) stats.withExtraSpaces++;
    if (normalized.includes('Ñ')) stats.withEnyeKept++;
    changes.push({
      id: c.id,
      code: c.code,
      rif: c.rif,
      isDefault: c.isDefault,
      name: c.name,
      newName: normalized,
      reasons,
    });
  }
  stats.toChange = changes.length;

  // Seleccionar muestra representativa (priorizando ejemplos con tildes y Ñ para inspección visual)
  const withEnyeSamples = changes.filter((x) => x.newName.includes('Ñ')).slice(0, 5);
  const withAccentSamples = changes
    .filter((x) => x.reasons.includes('tildes') && !withEnyeSamples.includes(x))
    .slice(0, 10);
  const sampleSet = new Set([...withEnyeSamples, ...withAccentSamples]);
  const samples = [...sampleSet];
  for (const x of changes) {
    if (samples.length >= limit) break;
    if (!sampleSet.has(x)) {
      sampleSet.add(x);
      samples.push(x);
    }
  }

  if (mode === 'simulate') {
    console.log(JSON.stringify({
      ok: true,
      mode: 'simulate',
      stats,
      skippedEmpty,
      samples: samples.slice(0, limit),
    }));
    return;
  }

  // mode === 'apply'
  if (changes.length === 0) {
    console.log(JSON.stringify({
      ok: true,
      mode: 'apply',
      stats,
      skippedEmpty,
      updated: 0,
      remainingDiffs: 0,
      backupPath: null,
    }));
    return;
  }

  fs.mkdirSync(backupDir, { recursive: true });
  const backupPath = path.join(
    backupDir,
    'clientes-nombres-antes-' + empresaKey + '-' + timestampStr() + '.json'
  );
  fs.writeFileSync(
    backupPath,
    JSON.stringify({
      empresa: empresaKey,
      createdAt: new Date().toISOString(),
      count: changes.length,
      items: changes.map((c) => ({ id: c.id, code: c.code, name: c.name, newName: c.newName })),
    }, null, 2),
    'utf8'
  );

  const ids = changes.map((c) => c.id);
  const newNames = changes.map((c) => c.newName);

  const updated = await prisma.$transaction(async (tx) => {
    return tx.$executeRawUnsafe(
      'UPDATE "Customer" AS c SET "name" = v.new_name, "updatedAt" = NOW() FROM UNNEST($1::text[], $2::text[]) AS v(id, new_name) WHERE c.id = v.id',
      ids,
      newNames
    );
  });

  // Verificación post-commit
  const afterCustomers = await prisma.customer.findMany({
    select: { id: true, name: true },
  });
  let remainingDiffs = 0;
  for (const c of afterCustomers) {
    const n = normalizeCustomerName(c.name);
    if (n && n !== c.name) remainingDiffs++;
  }

  console.log(JSON.stringify({
    ok: true,
    mode: 'apply',
    stats,
    skippedEmpty,
    updated: Number(updated),
    remainingDiffs,
    backupPath,
    samples: samples.slice(0, limit),
  }));
}

main()
  .catch((err) => {
    console.error(err && err.stack ? err.stack : String(err));
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
`;

function runBridge(empresa, isLocal, payload) {
  const inputJson = JSON.stringify(payload);
  let res;

  if (isLocal) {
    res = spawnSync(process.execPath, ['-e', REMOTE_RUNNER], {
      cwd: path.join(REPO_ROOT, 'apps', 'api'),
      input: inputJson,
      encoding: 'utf8',
      maxBuffer: 50 * 1024 * 1024,
    });
  } else {
    const b64Script = Buffer.from(REMOTE_RUNNER, 'utf8').toString('base64');
    const remoteCmd = `cd ${empresa.dir}/apps/api && node -e "eval(Buffer.from('${b64Script}','base64').toString('utf8'))"`;
    res = spawnSync(
      'ssh',
      ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', `root@${empresa.host}`, remoteCmd],
      {
        input: inputJson,
        encoding: 'utf8',
        maxBuffer: 50 * 1024 * 1024,
      }
    );
  }

  if (res.error) {
    throw new Error(`Error ejecutando puente Prisma (${empresa.key}): ${res.error.message}`);
  }
  if (res.status !== 0) {
    throw new Error(
      `Fallo en ${empresa.key} (exit ${res.status}):\n${(res.stderr || res.stdout || '').trim()}`
    );
  }

  const lines = String(res.stdout || '').trim().split(/\r?\n/).filter(Boolean);
  const lastLine = lines[lines.length - 1];
  try {
    return JSON.parse(lastLine);
  } catch (e) {
    throw new Error(`Salida JSON inválida en ${empresa.key}:\n${res.stdout}`);
  }
}

function main() {
  const opts = parseArgs(process.argv);
  if (opts.help) {
    printHelp();
    return;
  }

  const empresas = resolveEmpresas(opts.empresa);

  if (opts.restore) {
    if (empresas.length !== 1) {
      throw new Error('--restore solo puede ejecutarse sobre 1 empresa a la vez');
    }
    const emp = empresas[0];
    console.log(`\n== RESTAURANDO ${emp.label} (${emp.key}) desde ${opts.restore} ==`);
    const out = runBridge(emp, opts.local, {
      mode: 'restore',
      empresaKey: emp.key,
      restorePath: opts.restore,
    });
    console.log(`  Restaurados: ${out.restored} cliente(s)`);
    return;
  }

  const mode = opts.apply ? 'apply' : 'simulate';
  console.log(
    mode === 'apply'
      ? '=== MODO APLICAR (ESCRIBE EN BD CON RESPALDO PREVIO) ==='
      : '=== MODO SIMULACIÓN (SOLO LECTURA — NO MODIFICA LA BD) ==='
  );

  for (const emp of empresas) {
    console.log(`\n── ${emp.label} [${emp.key}] (${opts.local ? 'local' : emp.host}) ──`);
    const out = runBridge(emp, opts.local, {
      mode,
      empresaKey: emp.key,
      backupDir: opts.local ? path.join(REPO_ROOT, 'reportes') : '/root/backups',
      limit: opts.limit,
    });

    const s = out.stats;
    console.log(`  Total clientes:      ${s.total}`);
    console.log(`  Ya normalizados:     ${s.unchanged}`);
    console.log(`  Por normalizar:      ${s.toChange}`);
    console.log(
      `    - Con minúsculas:  ${s.withLowercase} | Con tildes/diéresis: ${s.withAccents} | Espacios extra: ${s.withExtraSpaces} | Conservan Ñ: ${s.withEnyeKept}`
    );
    if (out.skippedEmpty && out.skippedEmpty.length > 0) {
      console.log(`  Omitidos (vacíos):   ${out.skippedEmpty.length}`);
    }

    if (out.samples && out.samples.length > 0) {
      console.log(`  Muestra (${out.samples.length} de ${s.toChange}):`);
      for (const item of out.samples) {
        const tag = item.code || item.id.slice(0, 8);
        console.log(`    [${tag}] "${item.name}"  -->  "${item.newName}"`);
      }
    }

    if (mode === 'apply') {
      console.log(`  Respaldo guardado:   ${out.backupPath || '(sin cambios)'}`);
      console.log(`  Actualizados en BD:  ${out.updated}`);
      console.log(`  Pendientes después:  ${out.remainingDiffs}`);
    }
  }

  if (mode === 'simulate') {
    console.log('\nSimulación terminada. Para aplicar los cambios, vuelve a correr con --apply.');
  }
}

try {
  main();
} catch (err) {
  console.error(`\nError: ${err.message}`);
  process.exit(1);
}
