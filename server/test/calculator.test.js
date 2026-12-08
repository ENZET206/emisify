// Unit tests for the emission calculator (pure logic, no database).
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { calculate } = require('../src/services/calculator/calculator.service');
const { factors: factorList } = require('../database/data/factors');
const { todayKey, addDaysKey } = require('../src/utils/time');

const FACTORS = Object.fromEntries(factorList.map((f) => [f.key, f]));
const today = todayKey();
const calc = (slug, sub, inputs, factors = FACTORS) => calculate(slug, sub, { activityDate: today, ...inputs }, factors);

// Asserts that calculate() rejects with a 422 field error of the given code.
function assertFieldError(fn, field, code) {
  assert.throws(fn, (err) => {
    assert.equal(err.status, 422);
    assert.equal(err.details.fields[field]?.code, code, `expected ${field}=${code}, got ${JSON.stringify(err.details.fields)}`);
    return true;
  });
}

describe('listrik', () => {
  test('100 kWh per bulan = 87 kg CO₂e (100 × 0,87)', () => {
    const r = calc('electricity', 'kwh', { kwh: 100, period: 'month' });
    assert.equal(r.resultKg, 87);
    assert.equal(r.periodDays, 30);
    assert.equal(r.activityType, 'ELECTRICITY');
    assert.equal(r.impactCategory, 'ENERGY');
  });

  test('tagihan Rp144.470 pada tarif 1.444,70/kWh = 100 kWh = 87 kg', () => {
    const r = calc('electricity', 'bill', { amount: 144470, tariff: 'r1_1300', period: 'month' });
    assert.equal(r.quantity, 100);
    assert.equal(r.resultKg, 87);
  });

  test('angka dengan koma desimal diterima ("12,5")', () => {
    const r = calc('electricity', 'kwh', { kwh: '12,5', period: 'day' });
    assert.equal(r.resultKg, 10.875);
    assert.equal(r.periodDays, 1);
  });

  test('kesetaraan pohon: 87 kg ÷ (21/12) ≈ 49,7 pohon', () => {
    assert.equal(calc('electricity', 'kwh', { kwh: 100, period: 'month' }).equivalentTreesMonth, 49.7);
  });
});

describe('transportasi', () => {
  test('motor bensin 10 km/hari selama 5 hari = 50 km × 0,0572', () => {
    const r = calc('transport', 'private', { vehicle: 'motor', fuel: 'pertalite', distanceKm: 10, frequency: 'daily', count: 5 });
    assert.equal(r.quantity, 50);
    assert.equal(r.resultKg, 2.86);
    assert.equal(r.periodDays, 5);
  });

  test('mobil bensin 100 km/minggu selama 2 minggu = 200 km × 0,1906, periode 14 hari', () => {
    const r = calc('transport', 'private', { vehicle: 'car', fuel: 'pertamax', distanceKm: 100, frequency: 'weekly', count: 2 });
    assert.equal(r.resultKg, 38.12);
    assert.equal(r.periodDays, 14);
  });

  test('sekali jalan tidak memakai jumlah periode', () => {
    const r = calc('transport', 'public', { mode: 'bus', distanceKm: 20, frequency: 'once', count: 99 });
    assert.equal(r.resultKg, 2.03); // 20 × 0,10151
    assert.equal(r.inputs.count, undefined);
  });

  test('pesawat pulang-pergi dihitung 2× jarak', () => {
    const pp = calc('transport', 'air', { distanceKm: 900, roundTrip: 'yes' });
    const oneWay = calc('transport', 'air', { distanceKm: 900, roundTrip: 'no' });
    assert.equal(pp.resultKg, 412.704); // 1800 × 0,22928
    assert.equal(oneWay.resultKg, 206.352);
  });

  test('sepeda / jalan kaki = 0 emisi', () => {
    assert.equal(calc('transport', 'active', { mode: 'bicycle', distanceKm: 15, frequency: 'daily', count: 20 }).resultKg, 0);
  });

  test('solar hanya boleh untuk mobil, bukan motor', () => {
    assertFieldError(() => calc('transport', 'private', { vehicle: 'motor', fuel: 'diesel', distanceKm: 10, frequency: 'once' }), 'fuel', 'option');
    assert.ok(calc('transport', 'private', { vehicle: 'car', fuel: 'diesel', distanceKm: 10, frequency: 'once' }).resultKg > 0);
  });

  test('per minggu maksimal 52 minggu', () => {
    assertFieldError(() => calc('transport', 'public', { mode: 'train', distanceKm: 10, frequency: 'weekly', count: 53 }), 'count', 'max');
  });
});

describe('AC', () => {
  test('AC standar 1 PK, 8 jam × 30 hari = 192 kWh = 167,04 kg', () => {
    const r = calc('ac', 'non_inverter', { pk: '1', units: 1, hoursPerDay: 8, days: 30 });
    assert.equal(r.quantity, 192);
    assert.equal(r.resultKg, 167.04);
  });

  test('AC inverter 30% lebih hemat dari AC standar', () => {
    const inv = calc('ac', 'inverter', { pk: '1', units: 1, hoursPerDay: 8, days: 30 });
    assert.equal(inv.resultKg, 116.928); // 192 × 0,7 × 0,87
  });

  test('jumlah unit mengalikan hasil', () => {
    const one = calc('ac', 'non_inverter', { pk: '1.5', units: 1, hoursPerDay: 4, days: 10 });
    const three = calc('ac', 'non_inverter', { pk: '1.5', units: 3, hoursPerDay: 4, days: 10 });
    assert.equal(three.resultKg, Math.round(one.resultKg * 3 * 1000) / 1000);
  });
});

describe('perangkat elektronik', () => {
  test('laptop 50 W, 6 jam × 30 hari, masa pakai 3 tahun = pemakaian + porsi jejak produksi', () => {
    const r = calc('electronics', 'laptop', { watt: 50, hoursPerDay: 6, days: 30, lifespanYears: '3', condition: 'in_use' });
    const usage = (50 * 6 * 30 / 1000) * 0.87; // 7,83
    const embodied = (300 / (3 * 365)) * 30; // ≈ 8,219
    assert.equal(r.resultKg, Math.round((usage + embodied) * 1000) / 1000);
    assert.equal(r.breakdown.factors.length, 2);
  });

  test('barang "sudah tidak digunakan" = 0 jam pemakaian, tapi jejak produksi tetap dihitung', () => {
    const r = calc('electronics', 'laptop', { watt: 50, hoursPerDay: 6, days: 30, lifespanYears: '3', condition: 'unused' });
    assert.equal(r.quantity, 0);
    assert.equal(r.resultKg, 8.219);
  });

  test('"perangkat lain" wajib diberi nama dan tidak punya jejak produksi', () => {
    assertFieldError(() => calc('electronics', 'other', { watt: 20, hoursPerDay: 5, days: 10, condition: 'in_use' }), 'itemName', 'required');
    const r = calc('electronics', 'other', { itemName: 'Kipas angin', watt: 20, hoursPerDay: 5, days: 10, condition: 'in_use' });
    assert.equal(r.resultKg, 0.87); // 1 kWh × 0,87
    assert.deepEqual(r.itemName, { id: 'Kipas angin', en: 'Kipas angin' });
  });
});

describe('validasi input', () => {
  test('field wajib kosong', () => {
    assertFieldError(() => calc('electricity', 'kwh', { period: 'month' }), 'kwh', 'required');
  });

  test('angka negatif ditolak', () => {
    assertFieldError(() => calc('electricity', 'kwh', { kwh: -5, period: 'month' }), 'kwh', 'negative');
  });

  test('bukan angka ditolak', () => {
    assertFieldError(() => calc('electricity', 'kwh', { kwh: 'seratus', period: 'month' }), 'kwh', 'number');
  });

  test('di bawah batas minimum ditolak', () => {
    assertFieldError(() => calc('electricity', 'bill', { amount: 500, tariff: 'r1_900', period: 'month' }), 'amount', 'min');
  });

  test('bilangan bulat wajib untuk jumlah hari', () => {
    assertFieldError(() => calc('ac', 'non_inverter', { pk: '1', units: 1, hoursPerDay: 8, days: 2.5 }), 'days', 'integer');
  });

  test('pilihan yang tidak ada ditolak', () => {
    assertFieldError(() => calc('electricity', 'kwh', { kwh: 10, period: 'year' }), 'period', 'option');
  });

  test('tanggal masa depan ditolak', () => {
    assertFieldError(() => calc('electricity', 'kwh', { kwh: 10, period: 'day', activityDate: addDaysKey(today, 1) }), 'activityDate', 'future');
  });

  test('tanggal lebih dari 2 tahun lalu ditolak', () => {
    assertFieldError(() => calc('electricity', 'kwh', { kwh: 10, period: 'day', activityDate: addDaysKey(today, -731) }), 'activityDate', 'tooOld');
  });

  test('format tanggal salah ditolak', () => {
    assertFieldError(() => calc('electricity', 'kwh', { kwh: 10, period: 'day', activityDate: '17/11/2026' }), 'activityDate', 'date');
  });

  test('jenis aktivitas tidak dikenal → 400', () => {
    assert.throws(() => calc('kapal', 'laut', {}), (err) => err.status === 400 && err.code === 'INVALID_ACTIVITY');
    assert.throws(() => calc('electricity', 'solar', {}), (err) => err.status === 400);
  });

  test('faktor emisi belum di-seed → error jelas, bukan hasil 0', () => {
    assert.throws(() => calc('electricity', 'kwh', { kwh: 10, period: 'day' }, {}), (err) => err.status === 500 && err.code === 'FACTOR_MISSING');
  });
});

test('hasil menyimpan snapshot faktor untuk audit', () => {
  const r = calc('electricity', 'kwh', { kwh: 100, period: 'month' });
  const [f] = r.breakdown.factors;
  assert.equal(f.key, 'electricity.grid');
  assert.equal(f.value, 0.87);
  assert.equal(f.status, 'ESTIMATE');
  assert.ok(f.source);
});

describe('validasi faktor, satuan, dan input yang dulu lolos', () => {
  const withFactor = (key, changes) => ({ ...FACTORS, [key]: { ...FACTORS[key], ...changes } });
  const kwhInput = { kwh: 10, period: 'day' };

  test('tanggal yang tidak ada di kalender ditolak (31 Februari)', () => {
    const year = Number(today.slice(0, 4)) - 1;
    assertFieldError(() => calc('electricity', 'kwh', { ...kwhInput, activityDate: `${year}-02-31` }), 'activityDate', 'date');
  });

  test('nama bawaan JavaScript dijawab 400, bukan error 500', () => {
    for (const [slug, sub] of [['constructor', 'x'], ['transport', 'constructor'], ['electricity', '__proto__']]) {
      assert.throws(() => calc(slug, sub, {}), (e) => e.status === 400 && e.code === 'INVALID_ACTIVITY');
    }
  });

  test('faktor lama berstatus DEMO tidak dipakai', () => {
    assert.throws(() => calc('electricity', 'kwh', kwhInput, withFactor('electricity.grid', { status: 'DEMO' })), (e) => e.code === 'FACTOR_OUTDATED');
  });

  test('satuan atau nilai faktor yang salah ditolak', () => {
    for (const bad of [{ inputUnit: 'km' }, { outputUnit: 't CO2e' }, { value: -1 }, { value: NaN }]) {
      assert.throws(() => calc('electricity', 'kwh', kwhInput, withFactor('electricity.grid', bad)), (e) => e.code === 'FACTOR_INVALID');
    }
  });

  test('semua faktor punya satuan, sumber berpenanda, dan tidak ada yang berstatus DEMO', () => {
    for (const f of factorList) {
      assert.ok(['km', 'kWh', 'unit'].includes(f.inputUnit), f.key);
      assert.match(f.source, /^\[(Sumber|Turunan|Pendekatan|BELUM TERVERIFIKASI)\]/, f.key);
      assert.equal(f.status, 'ESTIMATE', f.key);
      assert.ok(f.value >= 0 && f.notes, f.key);
    }
  });

  test('faktor bahan bakar = nilai kalor × faktor IPCC ÷ konsumsi', () => {
    assert.equal(FACTORS['transport.motor.gasoline'].value, Math.round(((33e-6 * 69300) / 40) * 1e4) / 1e4);
    assert.equal(FACTORS['transport.car.diesel'].value, Math.round(((36e-6 * 74100) / 14) * 1e4) / 1e4);
  });

  test('hasil menyertakan asumsi dan sumber untuk "Lihat Asumsi"', () => {
    const r = calc('ac', 'inverter', { pk: '1', units: 1, hoursPerDay: 8, days: 30 });
    const text = r.breakdown.assumptions.map((a) => a.id).join(' ');
    assert.match(text, /800 W/);
    assert.match(text, /inverter/);
    assert.ok(r.breakdown.assumptions.every((a) => a.id && a.en));
    assert.ok(r.breakdown.factors.every((f) => f.source && f.notes));
  });

  test('asumsi transportasi sesuai modanya', () => {
    const text = (sub, input) => calc('transport', sub, input).breakdown.assumptions.map((a) => a.id).join(' ');
    const motor = text('private', { vehicle: 'motor', fuel: 'pertalite', distanceKm: 5, frequency: 'once' });
    assert.match(motor, /Konsumsi energi/);
    assert.doesNotMatch(motor, /DESNZ/);
    const flight = text('air', { distanceKm: 500, roundTrip: 'no' });
    assert.match(flight, /DESNZ/);
    assert.doesNotMatch(flight, /Konsumsi energi/);
  });

  test('input sama menghasilkan angka sama (dapat diuji ulang)', () => {
    const run = () => calc('transport', 'private', { vehicle: 'car', fuel: 'diesel', distanceKm: 37.5, frequency: 'weekly', count: 3 });
    assert.deepEqual(run(), run());
    assert.equal(run().resultKg, Math.round(37.5 * 3 * 0.1905 * 1000) / 1000);
  });
});

describe('angka rekomendasi cocok dengan asumsi yang ditulis', () => {
  const { recommendations, challenges } = require('../database/data/content');
  const bySlug = Object.fromEntries(recommendations.map((r) => [r.slug, r]));

  test('contoh hitungan tangan', () => {
    assert.equal(bySlug['atur-suhu-ac'].reductionKgPerMonth, 16.7); // 10% × 192 kWh × 0,87
    assert.equal(bySlug['rawat-filter-ac'].reductionKgPerMonth, 8.4); // 5% × 192 kWh × 0,87
    assert.equal(bySlug['gunakan-transportasi-umum'].reductionKgPerMonth, 5.3); // 200 km × (0,0572 − 0,03092)
    assert.equal(bySlug['perpanjang-umur-perangkat'].reductionKgPerMonth, 2.1); // 300/36 − 300/48
  });

  test('setiap tantangan menjelaskan asumsinya', () => {
    for (const c of challenges) assert.ok(c.content.id.assumption && c.content.en.assumption && c.reductionKgPerCheckin > 0, c.slug);
  });
});
