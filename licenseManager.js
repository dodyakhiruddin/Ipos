import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

// Baca kunci rahasia lisensi dari variabel lingkungan server (jangan hardcode di source code)
const SECRET_SALT = String(process.env.ERAPOS_LICENSE_SECRET || '');
const TRIAL_MAX_TRX = 50; // Batas maksimal transaksi Mode Trial ala IPOS 5

export function getMachineId() {
  try {
    const output = execSync('wmic csproduct get uuid', { encoding: 'utf8' });
    const lines = output.split('\n').map(l => l.trim()).filter(Boolean);
    const uuid = lines[1];
    if (uuid && uuid !== 'UNKNOWN-UUID') {
      return crypto.createHash('sha256').update(uuid).digest('hex').slice(0, 12).toUpperCase();
    }
  } catch {}

  try {
    const psUuid = execSync(
      'powershell -NoProfile -Command "(Get-CimInstance -ClassName Win32_ComputerSystemProduct).UUID"',
      { encoding: 'utf8' }
    ).trim();
    if (psUuid && psUuid !== 'UNKNOWN-UUID') {
      return crypto.createHash('sha256').update(psUuid).digest('hex').slice(0, 12).toUpperCase();
    }
  } catch {}

  return crypto.createHash('sha256').update(process.env.COMPUTERNAME || 'PC-KASIR').digest('hex').slice(0, 12).toUpperCase();
}

export function generateExpectedSerial(machineId) {
  if (!SECRET_SALT) return null;
  const hash = crypto
    .createHmac('sha256', SECRET_SALT)
    .update(machineId.trim().toUpperCase())
    .digest('hex')
    .toUpperCase();
  return `${hash.slice(0, 4)}-${hash.slice(4, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}`;
}

// Hitung total transaksi penjualan & pembelian dari folder .data
function countTotalTransactions(userDataPath) {
  try {
    const dataDir = path.join(userDataPath, '.data');
    if (!fs.existsSync(dataDir)) return 0;

    let total = 0;
    const files = fs.readdirSync(dataDir).filter(f => f.endsWith('.json'));
    for (const file of files) {
      try {
        const raw = JSON.parse(fs.readFileSync(path.join(dataDir, file), 'utf8'));
        const sales = Array.isArray(raw.sales) ? raw.sales.length : (Array.isArray(raw.penjualan) ? raw.penjualan.length : 0);
        const purchases = Array.isArray(raw.purchases) ? raw.purchases.length : (Array.isArray(raw.pembelian) ? raw.pembelian.length : 0);
        total += sales + purchases;
      } catch {}
    }
    return total;
  } catch {
    return 0;
  }
}

export function checkLicenseStatus(userDataPath) {
  const machineId = getMachineId();
  const licenseFile = path.join(userDataPath, 'license.json');
  const expectedSerial = generateExpectedSerial(machineId);

  let data = null;
  if (fs.existsSync(licenseFile)) {
    try {
      data = JSON.parse(fs.readFileSync(licenseFile, 'utf8'));
    } catch {
      data = null;
    }
  }

  // Pastikan file license.json tercatat saat pertama kali dijalankan
  if (!data) {
    data = { firstRun: Date.now() };
    try {
      fs.writeFileSync(licenseFile, JSON.stringify(data, null, 2), 'utf8');
    } catch {}
  }

  // Jika sudah diaktivasi dan Serial Key cocok
  if (expectedSerial && data.serial === expectedSerial) {
    return {
      status: 'ACTIVE',
      machineId,
      usedTrx: null,
      maxTrx: null,
      remainingTrx: null
    };
  }

  // Mode Trial berbasis kuota transaksi ala IPOS 5
  const usedTrx = countTotalTransactions(userDataPath);
  const remainingTrx = Math.max(0, TRIAL_MAX_TRX - usedTrx);

  if (remainingTrx > 0) {
    return {
      status: 'TRIAL',
      machineId,
      usedTrx,
      maxTrx: TRIAL_MAX_TRX,
      remainingTrx
    };
  }

  return {
    status: 'EXPIRED',
    machineId,
    usedTrx,
    maxTrx: TRIAL_MAX_TRX,
    remainingTrx: 0
  };
}

export function activateSerial(userDataPath, inputSerial) {
  const machineId = getMachineId();
  const expectedSerial = generateExpectedSerial(machineId);
  if (!expectedSerial) {
    return {
      success: false,
      message: 'Kunci rahasia lisensi belum dikonfigurasi pada server (ERAPOS_LICENSE_SECRET).'
    };
  }
  const cleaned = String(inputSerial || '').trim().toUpperCase();

  if (cleaned === expectedSerial) {
    const licenseFile = path.join(userDataPath, 'license.json');
    let existing = {};
    if (fs.existsSync(licenseFile)) {
      try {
        existing = JSON.parse(fs.readFileSync(licenseFile, 'utf8'));
      } catch {}
    }
    fs.writeFileSync(
      licenseFile,
      JSON.stringify({ ...existing, serial: cleaned, activatedAt: Date.now() }, null, 2),
      'utf8'
    );
    return { success: true };
  }

  return { success: false, message: 'Serial Key tidak valid untuk ID Perangkat ini.' };
}