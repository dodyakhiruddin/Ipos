import { generateExpectedSerial } from './licenseManager.js';

const pembeliMachineId = process.argv[2];
if (!pembeliMachineId) {
  console.log('Cara pakai: node keygen.js <ID_PERANGKAT_PEMBELI>');
  process.exit(1);
}

console.log('ID Perangkat :', pembeliMachineId.toUpperCase());
console.log('Serial Key   :', generateExpectedSerial(pembeliMachineId));