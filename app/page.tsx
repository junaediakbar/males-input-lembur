/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';
import React, { useState } from 'react';
import {
  Calendar,
  Download,
  Filter,
  RefreshCw,
  Code,
  Copy,
  Check,
  AlertCircle,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

export default function LemburScriptGenerator() {
  const [selectedMonth, setSelectedMonth] = useState('2025-11');
  const [attendanceData, setAttendanceData] = useState([]);
  const [filteredData, setFilteredData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [generatedScript, setGeneratedScript] = useState('');
  const [copied, setCopied] = useState(false);

  // Filter states
  const [filters, setFilters] = useState({
    jadwalKerja: 'all',
    minJamLembur: 1,
    tanggalMulai: '',
    tanggalAkhir: '',
    jenisLembur: 'Lembur Akhir',
    keterangan: 'Penyelesaian pekerjaan',
  });

  const jadwalKerjaOptions = [
    'all',
    'Gilir I Umum 2024',
    'Gilir II Umum 2024',
    'Gilir III Umum 2024',
    'OFF',
  ];

  const jenisLemburOptions = [
    'Lembur Awal',
    'Lembur Akhir',
    'Lembur Khusus',
    'Lembur Proyek',
    'Lembur Pemeliharaan',
    'Lembur Emergency',
    'Lembur Libur Nasional',
    'Lembur Produksi',
    'Lembur Pengurasan WSRT',
    'Lembur Perbaikan Mesin',
    'Lembur Stock Opname',
  ];

  const fetchAttendanceData = async () => {
    setLoading(true);
    setError('');

    try {
      const [year, month] = selectedMonth.split('-');
      const url = `https://ess.peruri.co.id/ess/index.php/kehadiran/data_kehadiran/tabel_data_kehadiran/${month}-${year}`;

      const response = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(
          'Gagal mengambil data. Pastikan Anda sudah login di ESS Peruri.'
        );
      }

      const data = await response.json();

      if (!data.data || data.data.length === 0) {
        throw new Error('Tidak ada data kehadiran untuk bulan ini.');
      }

      // Parse data
      const parsed = data.data.map((row: any[], idx: number) => {
        const jadwal = row[5] || '';
        const tapIn = row[6] || '';
        const tapOut = row[7] || '';

        // Extract date from row[4] (e.g., "Senin, 3 November 2025")
        const dateMatch = row[4].match(/(\d+)\s+(\w+)\s+(\d{4})/);
        let tanggal = '';
        if (dateMatch) {
          const months = {
            Januari: '01',
            Februari: '02',
            Maret: '03',
            April: '04',
            Mei: '05',
            Juni: '06',
            Juli: '07',
            Agustus: '08',
            September: '09',
            Oktober: '10',
            November: '11',
            Desember: '12',
          };
          const day = dateMatch[1].padStart(2, '0');
          const monthName = dateMatch[2];
          const year = dateMatch[3];
          tanggal = `${day}-${
            months[monthName as keyof typeof months]
          }-${year}`;
        }

        // Extract time from tap in/out
        const jamMasukMatch = tapIn.match(
          /(\d{1,2}\s+\w+\s+\d{4})<br>\s*(\d{2}:\d{2})/
        );
        const jamKeluarMatch = tapOut.match(
          /(\d{1,2}\s+\w+\s+\d{4})<br>\s*(\d{2}:\d{2})/
        );

        const jamMasuk = jamMasukMatch ? jamMasukMatch[2] : '';
        const jamKeluar = jamKeluarMatch ? jamKeluarMatch[2] : '';

        // Extract shift name
        const shiftMatch = jadwal.match(/^([^<]+)/);
        const shift = shiftMatch ? shiftMatch[1].trim() : '';

        return {
          id: idx + 1,
          tanggal,
          hari: row[4],
          jadwalKerja: shift,
          jamMasuk,
          jamKeluar,
          np: row[2],
          nama: row[3],
        };
      });

      setAttendanceData(parsed);
      applyFilters(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  const hitungJamLembur = (jamKeluar: string, batasJam = '16:30') => {
    if (!jamKeluar) return 0;

    const [h1, m1] = jamKeluar.split(':').map(Number);
    const [h2, m2] = batasJam.split(':').map(Number);

    const menit1 = h1 * 60 + m1;
    const menit2 = h2 * 60 + m2;

    const selisihMenit = menit1 - menit2;
    return selisihMenit / 60;
  };

  const applyFilters = (data = attendanceData) => {
    const filtered = data.filter((item: any) => {
      // Filter jadwal kerja
      if (
        filters.jadwalKerja !== 'all' &&
        item.jadwalKerja !== filters.jadwalKerja
      ) {
        return false;
      }

      // Filter minimal jam lembur
      const jamLembur = hitungJamLembur(item.jamKeluar as string);
      if (jamLembur < filters.minJamLembur) {
        return false;
      }

      // Filter tanggal range
      if (
        filters.tanggalMulai &&
        item.tanggal &&
        item.tanggal < filters.tanggalMulai.split('-').reverse().join('-')
      ) {
        return false;
      }
      if (
        filters.tanggalAkhir &&
        item.tanggal > filters.tanggalAkhir.split('-').reverse().join('-')
      ) {
        return false;
      }

      // Harus ada jam keluar
      if (!item.jamKeluar) return false;

      return true;
    });

    setFilteredData(filtered);
  };

  const generateScript = () => {
    if (filteredData.length === 0) {
      setError('Tidak ada data yang memenuhi kriteria filter.');
      return;
    }

    const dataArray = filteredData.map((d: any) => ({
      date: d.tanggal,
      jamMasuk: d.jamMasuk,
      jamKeluar: d.jamKeluar,
      shift: d.jadwalKerja,
    }));

    const np = (filteredData[0] as any)?.np || '7827';

    const script = `// PASTE SCRIPT INI DI BROWSER CONSOLE (F12 -> Console)
// Pastikan Anda sudah berada di halaman form input lembur
// URL: https://ess.peruri.co.id/ess/index.php/lembur/pengajuan_lembur

// Data attendance yang sudah difilter
const attendanceData = ${JSON.stringify(dataArray, null, 2)};

// Konfigurasi
const CONFIG = {
  np: "${np}",
  jenisLembur: "${filters.jenisLembur}",
  keterangan: "${filters.keterangan}",
  batasJamNormal: "16:30",
  minimalJamLembur: ${filters.minJamLembur}
};

// Fungsi untuk menghitung durasi lembur
function hitungJamLembur(jamKeluar, batasJam) {
  const [h1, m1] = jamKeluar.split(':').map(Number);
  const [h2, m2] = batasJam.split(':').map(Number);
  
  const menit1 = h1 * 60 + m1;
  const menit2 = h2 * 60 + m2;
  
  const selisihMenit = menit1 - menit2;
  return selisihMenit / 60;
}

// Fungsi untuk konversi format tanggal dd-mm-yyyy ke yyyy-mm-dd
function konversiTanggal(tanggal) {
  const [day, month, year] = tanggal.split('-');
  return \`\${year}-\${month}-\${day}\`;
}

// Fungsi untuk menambah row
function tambahRow() {
  const input = document.getElementById('tambah_baris');
  if (input) {
    input.value = 1;
    const btn = document.getElementById('addNewRowTable');
    if (btn) btn.click();
  }
}

// Fungsi untuk mengisi form di row tertentu
function isiRow(index, data) {
  const i = index;
  
  // Set No. Pokok
  const npSelect = document.getElementById(\`no_pokok\${i}\`);
  if (npSelect) {
    $(npSelect).val(CONFIG.np).trigger('change');
  }
  
  // Set Tertanggal
  const tglDws = document.getElementById(\`tgl_dws\${i}\`);
  if (tglDws) tglDws.value = konversiTanggal(data.date);
  
  // Set Tanggal Mulai
  const tglMulai = document.getElementById(\`tgl_mulai\${i}\`);
  if (tglMulai) tglMulai.value = konversiTanggal(data.date);
  
  // Set Jam Mulai
  const jamMulai = document.getElementById(\`jamMulai\${i}\`);
  if (jamMulai) jamMulai.value = CONFIG.batasJamNormal;
  
  // Set Tanggal Selesai
  const tglSelesai = document.getElementById(\`tgl_selesai\${i}\`);
  if (tglSelesai) tglSelesai.value = konversiTanggal(data.date);
  
  // Set Jam Selesai
  const jamSelesai = document.getElementById(\`jamSelesai\${i}\`);
  if (jamSelesai) jamSelesai.value = data.jamKeluar;
  
  // Set Jenis Lembur
  const alasan = document.getElementById(\`alasan\${i}\`);
  if (alasan) {
    $(alasan).val(CONFIG.jenisLembur).trigger('change');
  }
  
  // Set Keterangan
  const ket = document.getElementById(\`keterangan\${i}\`);
  if (ket) ket.value = CONFIG.keterangan;
  
  // Trigger perhitungan jam
  if (typeof getWaktu === 'function') {
    getWaktu(i);
  }
  if (typeof changeNpDanTanggal === 'function') {
    changeNpDanTanggal(i);
  }
}

// Fungsi delay
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Main function
async function autoFillLembur() {
  console.log("🚀 Memulai automasi input lembur...");
  console.log(\`✅ Total data: \${attendanceData.length} hari\`);
  
  attendanceData.forEach((d, idx) => {
    const jam = hitungJamLembur(d.jamKeluar, CONFIG.batasJamNormal);
    console.log(\`   📅 \${idx + 1}. \${d.date} - Keluar: \${d.jamKeluar} - Lembur: ~\${jam.toFixed(1)} jam\`);
  });
  
  // Isi row pertama
  console.log("📝 Mengisi row pertama...");
  isiRow(1, attendanceData[0]);
  await delay(500);
  
  // Tambah dan isi row berikutnya
  for (let i = 1; i < attendanceData.length; i++) {
    console.log(\`➕ Menambah row \${i + 1}...\`);
    tambahRow();
    await delay(800);
    
    const rowIndex = i + 1;
    console.log(\`📝 Mengisi row \${rowIndex}...\`);
    isiRow(rowIndex, attendanceData[i]);
    await delay(500);
  }
  
  console.log("✅ Selesai! Silakan review data sebelum Save.");
  console.log("⚠️ Pastikan memilih NP Approver di setiap row.");
}

// Jalankan
console.log("${'='.repeat(50)}");
console.log("AUTO FILL FORM LEMBUR - PERURI ESS");
console.log("Generated: ${new Date().toLocaleString('id-ID')}");
console.log("${'='.repeat(50)}");
autoFillLembur();`;

    setGeneratedScript(script);
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(generatedScript);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadScript = () => {
    const blob = new Blob([generatedScript], { type: 'text/javascript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lembur-script-${selectedMonth}.js`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
                <Code className="text-indigo-600" size={32} />
                Generator Script Lembur
              </h1>
              <p className="text-gray-600 mt-2">
                ESS Peruri - Automasi Input Pengajuan Lembur
              </p>
            </div>
            <div className="text-right">
              <div className="text-sm text-gray-500">Prerequisite:</div>
              <div className="text-xs text-gray-400 mt-1">
                Login di ess.peruri.co.id
              </div>
            </div>
          </div>
        </div>

        {/* Step 1: Pilih Bulan */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <Calendar className="text-indigo-600" size={24} />
            Step 1: Pilih Bulan
          </h2>
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Bulan & Tahun
              </label>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
            <button
              onClick={fetchAttendanceData}
              disabled={loading}
              className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2 transition"
            >
              {loading ? (
                <>
                  <RefreshCw className="animate-spin" size={20} />
                  Loading...
                </>
              ) : (
                <>
                  <Download size={20} />
                  Ambil Data
                </>
              )}
            </button>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <Alert className="mb-6 border-red-200 bg-red-50">
            <AlertCircle className="text-red-600" />
            <AlertDescription className="text-red-800">
              {error}
            </AlertDescription>
          </Alert>
        )}

        {/* Step 2: Filter Data */}
        {attendanceData.length > 0 && (
          <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <Filter className="text-indigo-600" size={24} />
              Step 2: Filter Data Kehadiran
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Jadwal Kerja
                </label>
                <select
                  value={filters.jadwalKerja}
                  onChange={(e) =>
                    setFilters({ ...filters, jadwalKerja: e.target.value })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                >
                  {jadwalKerjaOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt === 'all' ? 'Semua Jadwal' : opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Minimal Jam Lembur
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={filters.minJamLembur}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      minJamLembur: parseFloat(e.target.value),
                    })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Jenis Lembur
                </label>
                <select
                  value={filters.jenisLembur}
                  onChange={(e) =>
                    setFilters({ ...filters, jenisLembur: e.target.value })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                >
                  {jenisLemburOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Tanggal Mulai
                </label>
                <input
                  type="date"
                  value={filters.tanggalMulai}
                  onChange={(e) =>
                    setFilters({ ...filters, tanggalMulai: e.target.value })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Tanggal Akhir
                </label>
                <input
                  type="date"
                  value={filters.tanggalAkhir}
                  onChange={(e) =>
                    setFilters({ ...filters, tanggalAkhir: e.target.value })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Keterangan
                </label>
                <input
                  type="text"
                  value={filters.keterangan}
                  onChange={(e) =>
                    setFilters({ ...filters, keterangan: e.target.value })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  placeholder="Alasan lembur"
                />
              </div>
            </div>

            <button
              onClick={() => applyFilters()}
              className="w-full px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition flex items-center justify-center gap-2"
            >
              <Filter size={20} />
              Terapkan Filter ({filteredData.length} data)
            </button>
          </div>
        )}

        {/* Step 3: Preview Data */}
        {filteredData.length > 0 && (
          <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">
              Step 3: Preview Data Lembur
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium text-gray-700">
                      No
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-gray-700">
                      Tanggal
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-gray-700">
                      Hari
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-gray-700">
                      Jadwal
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-gray-700">
                      Masuk
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-gray-700">
                      Keluar
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-gray-700">
                      Jam Lembur
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredData.map((item: any, idx: number) => (
                    <tr key={item.id as string} className="hover:bg-gray-50">
                      <td className="px-4 py-3">{idx + 1}</td>
                      <td className="px-4 py-3 font-medium">{item.tanggal}</td>
                      <td className="px-4 py-3 text-gray-600">{item.hari}</td>
                      <td className="px-4 py-3 text-sm text-gray-500">
                        {item.jadwalKerja}
                      </td>
                      <td className="px-4 py-3">{item.jamMasuk}</td>
                      <td className="px-4 py-3 font-semibold text-indigo-600">
                        {item.jamKeluar}
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-1 bg-green-100 text-green-800 rounded text-xs font-medium">
                          ~{hitungJamLembur(item.jamKeluar).toFixed(1)} jam
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex justify-between items-center">
              <div className="text-sm text-gray-600">
                Total:{' '}
                <span className="font-semibold">{filteredData.length}</span>{' '}
                hari memenuhi kriteria lembur
              </div>
              <button
                onClick={generateScript}
                className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition flex items-center gap-2"
              >
                <Code size={20} />
                Generate Script
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Generated Script */}
        {generatedScript && (
          <div className="bg-white rounded-lg shadow-lg p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">
              Step 4: Copy & Paste Script
            </h2>

            <Alert className="mb-4 border-blue-200 bg-blue-50">
              <AlertCircle className="text-blue-600" />
              <AlertDescription className="text-blue-800">
                <strong>Cara Pakai:</strong> Copy script di bawah → Buka halaman
                Form Lembur → Tekan F12 (Console) → Paste → Enter
              </AlertDescription>
            </Alert>

            <div className="relative">
              <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto text-xs max-h-96">
                {generatedScript}
              </pre>

              <div className="absolute top-2 right-2 flex gap-2">
                <button
                  onClick={copyToClipboard}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition flex items-center gap-2 text-sm"
                >
                  {copied ? (
                    <>
                      <Check size={16} />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy size={16} />
                      Copy
                    </>
                  )}
                </button>
                <button
                  onClick={downloadScript}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition flex items-center gap-2 text-sm"
                >
                  <Download size={16} />
                  Download
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
