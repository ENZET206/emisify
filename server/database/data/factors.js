// Faktor emisi Emisify beserta asal angkanya. Setiap sumber diberi salah satu penanda:
//   [Sumber]               angka diambil langsung dari publikasi yang disebut.
//   [Turunan]              faktor resmi digabung dengan asumsi Emisify (asumsinya belum terverifikasi).
//   [Pendekatan]           angka resmi negara lain, belum disesuaikan dengan kondisi Indonesia.
//   [BELUM TERVERIFIKASI]  belum ada publikasi yang bisa ditelusuri, jangan dipakai sebagai angka resmi.
// Semua faktor berstatus ESTIMATE: tidak ada yang sudah divalidasi pihak berwenang untuk penggunaan ini.
// Setelah mengubah file ini jalankan `yarn seed` supaya tabel EmissionFactor ikut berubah.

const r4 = (n) => Math.round(n * 10000) / 10000;

// Faktor emisi jaringan JAMALI, combined margin ex post tahun 2019 (Ditjen Ketenagalistrikan ESDM): 0,87 t CO2/MWh.
const GRID = 0.87;

// Nilai kalor (Pedoman Inventarisasi GRK Nasional, KLH, Buku II Volume 1) × faktor emisi CO2 default IPCC 2006.
const GASOLINE_TJ_PER_L = 33e-6;
const GASOLINE_KG_PER_TJ = 69300;
const DIESEL_TJ_PER_L = 36e-6;
const DIESEL_KG_PER_TJ = 74100;
const GASOLINE_KG_PER_L = r4(GASOLINE_TJ_PER_L * GASOLINE_KG_PER_TJ); // 2,2869 kg CO2 per liter
const DIESEL_KG_PER_L = r4(DIESEL_TJ_PER_L * DIESEL_KG_PER_TJ); // 2,6676 kg CO2 per liter

// Asumsi konsumsi energi kendaraan. BELUM TERVERIFIKASI.
const KM_PER_L = { motor: 40, carGasoline: 12, carDiesel: 14 };
const KWH_PER_KM = { motor: 0.03, car: 0.15 };

// Kendaraan umum dan pesawat: UK Government (DESNZ) GHG Conversion Factors 2026, kg CO2e per penumpang km.
const DESNZ_2026 = { bus: 0.10151, train: 0.03092, domesticFlight: 0.22928 };

const GRID_SOURCE = '[Sumber] Faktor Emisi GRK Sistem Interkoneksi Ketenagalistrikan 2019, JAMALI combined margin ex post, Ditjen Ketenagalistrikan ESDM (0,87 t CO2/MWh)';
const GRID_NOTES = 'Berlaku untuk sistem Jawa, Madura, Bali. Wilayah lain memakai nilai berbeda. Combined margin disusun untuk baseline proyek mitigasi, jadi dipakai di sini sebagai pendekatan emisi konsumsi. Periksa publikasi ESDM yang lebih baru.';
const FUEL_SOURCE_GASOLINE = '[Turunan] Nilai kalor bensin 33×10⁻⁶ TJ/L (Pedoman Inventarisasi GRK Nasional, KLH) × 69.300 kg CO2/TJ (IPCC 2006) = 2,2869 kg CO2/L';
const FUEL_SOURCE_DIESEL = '[Turunan] Nilai kalor solar 36×10⁻⁶ TJ/L (Pedoman Inventarisasi GRK Nasional, KLH) × 74.100 kg CO2/TJ (IPCC 2006) = 2,6676 kg CO2/L';
const co2Only = 'Hanya CO2 dari pembakaran (CH4 dan N2O belum dihitung).';

const factors = [
  {
    key: 'electricity.grid', activityType: 'ELECTRICITY', value: GRID, inputUnit: 'kWh', year: 2019, status: 'ESTIMATE',
    name: { id: 'Listrik jaringan PLN (Jawa, Madura, Bali)', en: 'PLN grid electricity (Java, Madura, Bali)' },
    source: GRID_SOURCE, notes: GRID_NOTES,
  },
  {
    key: 'ac.grid', activityType: 'AC', value: GRID, inputUnit: 'kWh', year: 2019, status: 'ESTIMATE',
    name: { id: 'Listrik untuk AC', en: 'Electricity for air conditioning' },
    source: GRID_SOURCE,
    notes: `${GRID_NOTES} Daya AC per PK (1 PK = 800 W) dan penghematan inverter 30% adalah asumsi yang BELUM TERVERIFIKASI.`,
  },
  {
    key: 'electronics.grid', activityType: 'ELECTRONICS', value: GRID, inputUnit: 'kWh', year: 2019, status: 'ESTIMATE',
    name: { id: 'Listrik untuk perangkat elektronik', en: 'Electricity for electronic devices' },
    source: GRID_SOURCE,
    notes: `${GRID_NOTES} Daya bawaan tiap perangkat adalah asumsi yang BELUM TERVERIFIKASI dan dapat diubah pengguna.`,
  },
  {
    key: 'transport.motor.gasoline', activityType: 'TRANSPORT', value: r4(GASOLINE_KG_PER_L / KM_PER_L.motor), inputUnit: 'km', status: 'ESTIMATE',
    name: { id: 'Motor bensin', en: 'Gasoline motorcycle' },
    source: `${FUEL_SOURCE_GASOLINE}, dibagi asumsi ${KM_PER_L.motor} km/L`,
    notes: `${co2Only} Asumsi konsumsi ${KM_PER_L.motor} km/L BELUM TERVERIFIKASI. Pertalite dan Pertamax memakai faktor bensin yang sama.`,
  },
  {
    key: 'transport.motor.electric', activityType: 'TRANSPORT', value: r4(KWH_PER_KM.motor * GRID), inputUnit: 'km', status: 'ESTIMATE',
    name: { id: 'Motor listrik', en: 'Electric motorcycle' },
    source: `[Turunan] asumsi ${KWH_PER_KM.motor} kWh/km × faktor grid JAMALI ${GRID} kg CO2/kWh`,
    notes: `Asumsi ${KWH_PER_KM.motor} kWh/km BELUM TERVERIFIKASI. Emisi produksi baterai belum dihitung.`,
  },
  {
    key: 'transport.car.gasoline', activityType: 'TRANSPORT', value: r4(GASOLINE_KG_PER_L / KM_PER_L.carGasoline), inputUnit: 'km', status: 'ESTIMATE',
    name: { id: 'Mobil bensin', en: 'Gasoline car' },
    source: `${FUEL_SOURCE_GASOLINE}, dibagi asumsi ${KM_PER_L.carGasoline} km/L`,
    notes: `${co2Only} Asumsi ${KM_PER_L.carGasoline} km/L BELUM TERVERIFIKASI. Dihitung per kendaraan, bukan per penumpang.`,
  },
  {
    key: 'transport.car.diesel', activityType: 'TRANSPORT', value: r4(DIESEL_KG_PER_L / KM_PER_L.carDiesel), inputUnit: 'km', status: 'ESTIMATE',
    name: { id: 'Mobil diesel (Solar/Dexlite)', en: 'Diesel car' },
    source: `${FUEL_SOURCE_DIESEL}, dibagi asumsi ${KM_PER_L.carDiesel} km/L`,
    notes: `${co2Only} Asumsi ${KM_PER_L.carDiesel} km/L BELUM TERVERIFIKASI. Dihitung per kendaraan.`,
  },
  {
    key: 'transport.car.electric', activityType: 'TRANSPORT', value: r4(KWH_PER_KM.car * GRID), inputUnit: 'km', status: 'ESTIMATE',
    name: { id: 'Mobil listrik', en: 'Electric car' },
    source: `[Turunan] asumsi ${KWH_PER_KM.car} kWh/km × faktor grid JAMALI ${GRID} kg CO2/kWh`,
    notes: `Asumsi ${KWH_PER_KM.car} kWh/km BELUM TERVERIFIKASI. Emisi produksi baterai belum dihitung.`,
  },
  {
    key: 'transport.bus', activityType: 'TRANSPORT', value: DESNZ_2026.bus, inputUnit: 'km', year: 2026, status: 'ESTIMATE',
    name: { id: 'Bus (per penumpang)', en: 'Bus (per passenger)' },
    source: '[Pendekatan] UK DESNZ GHG Conversion Factors 2026, Average local bus (0,10151 kg CO2e per penumpang km)',
    notes: 'Data Inggris. Belum disesuaikan dengan okupansi dan armada bus di Indonesia.',
  },
  {
    key: 'transport.train', activityType: 'TRANSPORT', value: DESNZ_2026.train, inputUnit: 'km', year: 2026, status: 'ESTIMATE',
    name: { id: 'Kereta / KRL (per penumpang)', en: 'Train / commuter rail (per passenger)' },
    source: '[Pendekatan] UK DESNZ GHG Conversion Factors 2026, National rail (0,03092 kg CO2e per penumpang km)',
    notes: 'Data Inggris. Belum disesuaikan dengan bauran listrik KRL dan MRT di Indonesia.',
  },
  {
    key: 'transport.ojek', activityType: 'TRANSPORT', value: r4(GASOLINE_KG_PER_L / KM_PER_L.motor), inputUnit: 'km', status: 'ESTIMATE',
    name: { id: 'Ojek online (motor bensin)', en: 'Ride hailing motorcycle' },
    source: `${FUEL_SOURCE_GASOLINE}, dibagi asumsi ${KM_PER_L.motor} km/L`,
    notes: `${co2Only} Sama dengan motor bensin (BELUM TERVERIFIKASI untuk konsumsi). Perjalanan kosong pengemudi tidak dihitung.`,
  },
  {
    key: 'transport.plane', activityType: 'TRANSPORT', value: DESNZ_2026.domesticFlight, inputUnit: 'km', year: 2026, status: 'ESTIMATE',
    name: { id: 'Pesawat domestik (per penumpang)', en: 'Domestic flight (per passenger)' },
    source: '[Pendekatan] UK DESNZ GHG Conversion Factors 2026, Domestic flight average passenger with radiative forcing (0,22928 kg CO2e per penumpang km)',
    notes: 'Data penerbangan domestik Inggris, termasuk efek radiative forcing. Nilai nyata bergantung pesawat, rute, dan tingkat keterisian.',
  },
  {
    key: 'transport.active', activityType: 'TRANSPORT', value: 0, inputUnit: 'km', status: 'ESTIMATE',
    name: { id: 'Sepeda / jalan kaki', en: 'Cycling / walking' },
    source: '[Sumber] Tidak ada pembakaran bahan bakar, sehingga emisi langsung bernilai nol',
    notes: 'Emisi tidak langsung (makanan, produksi sepeda) tidak dihitung.',
  },
];

// Jejak produksi perangkat dalam kg CO2e per unit. BELUM TERVERIFIKASI: tidak ada dokumen rujukan spesifik.
const EMBODIED = { laptop: 300, smartphone: 60, tablet: 100, tv: 400, desktop: 500, headphone: 10, smartwatch: 15, refrigerator: 350 };
const DEVICE_NAMES = {
  laptop: ['Laptop', 'Laptop'], smartphone: ['Smartphone', 'Smartphone'], tablet: ['Tablet', 'Tablet'], tv: ['Televisi', 'Television'],
  desktop: ['PC Desktop', 'Desktop PC'], headphone: ['Headphone', 'Headphones'], smartwatch: ['Smartwatch', 'Smartwatch'], refrigerator: ['Kulkas', 'Refrigerator'],
};
for (const [device, kg] of Object.entries(EMBODIED)) {
  factors.push({
    key: `electronics.embodied.${device}`, activityType: 'ELECTRONICS', value: kg, inputUnit: 'unit', status: 'ESTIMATE',
    name: { id: `Jejak produksi ${DEVICE_NAMES[device][0]}`, en: `Manufacturing footprint of ${DEVICE_NAMES[device][1]}` },
    source: '[BELUM TERVERIFIKASI] Perkiraan kasar tim Emisify, belum ditelusuri ke laporan jejak produk tertentu',
    notes: 'Nilai nyata sangat bergantung merek dan model. Dibagi rata selama masa penggunaan untuk mendapat porsi per periode.',
  });
}

module.exports = { factors, GRID, EMBODIED };
