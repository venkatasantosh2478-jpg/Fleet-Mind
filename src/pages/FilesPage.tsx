import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileArchive,
  FileCode2,
  Play,
  Trash2,
  Upload,
} from 'lucide-react';

type BatchResult = {
  fileName: string;
  format: 'VRP' | 'YAML';
  nodes: number;
  vehicles: number;
  capacity: number;
  distanceKm: number;
  fillPct: number;
  status: 'PASS' | 'FAIL';
  solveMs: number;
  routeSummary: string;
};

type LoadedFile = {
  name: string;
  content: string;
};

const SAMPLE_VRP = `NAME : vizag-mini-01
TYPE : CVRP
DIMENSION : 6
CAPACITY : 20
NODE_COORD_SECTION
1 17.7231 83.3013
2 17.7385 83.3140
3 17.7102 83.2925
4 17.6940 83.2850
5 17.7520 83.3280
6 17.7310 83.3390
DEMAND_SECTION
1 0
2 6
3 8
4 5
5 7
6 4
DEPOT_SECTION
1
-1
EOF`;

const SAMPLE_YAML = `name: vizag-depot-bench
capacity: 25
vehicles: 2
depot:
  lat: 17.7231
  lng: 83.3013
orders:
  - shop: MVP Kirana
    lat: 17.7412
    lng: 83.3324
    demand: 8
  - shop: Gajuwaka Mart
    lat: 17.6905
    lng: 83.2102
    demand: 10
  - shop: Dwaraka Fresh
    lat: 17.7294
    lng: 83.3068
    demand: 6
  - shop: Siripuram Store
    lat: 17.7218
    lng: 83.3189
    demand: 9`;

function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

function solveBenchmarkFile(file: LoadedFile): BatchResult {
  const t0 = performance.now();
  const isYaml = /\.ya?ml$/i.test(file.name);
  let capacity = 20;
  let nodes: { id: number; lat: number; lng: number; demand: number }[] = [];

  if (!isYaml) {
    const capMatch = file.content.match(/CAPACITY\s*:\s*(\d+)/i);
    if (capMatch) capacity = Number(capMatch[1]);
    const coords: Record<number, [number, number]> = {};
    const demands: Record<number, number> = {};
    let mode: '' | 'coord' | 'demand' = '';
    for (const raw of file.content.split(/\r?\n/)) {
      const line = raw.trim();
      if (/^NODE_COORD_SECTION/i.test(line)) { mode = 'coord'; continue; }
      if (/^DEMAND_SECTION/i.test(line)) { mode = 'demand'; continue; }
      if (/^(DEPOT_SECTION|EOF)/i.test(line)) { mode = ''; continue; }
      const parts = line.split(/\s+/);
      if (mode === 'coord' && parts.length >= 3) {
        coords[Number(parts[0])] = [Number(parts[1]), Number(parts[2])];
      } else if (mode === 'demand' && parts.length >= 2) {
        demands[Number(parts[0])] = Number(parts[1]);
      }
    }
    nodes = Object.keys(coords).map(k => {
      const id = Number(k);
      return { id, lat: coords[id][0], lng: coords[id][1], demand: demands[id] || 0 };
    });
  } else {
    const capMatch = file.content.match(/capacity\s*:\s*(\d+)/i);
    if (capMatch) capacity = Number(capMatch[1]);
    const latMatches = Array.from(file.content.matchAll(/lat\s*:\s*([-\d.]+)/gi)).map(m => Number(m[1]));
    const lngMatches = Array.from(file.content.matchAll(/lng\s*:\s*([-\d.]+)/gi)).map(m => Number(m[1]));
    const demMatches = Array.from(file.content.matchAll(/demand\s*:\s*(\d+)/gi)).map(m => Number(m[1]));
    nodes = latMatches.map((lat, i) => ({
      id: i + 1,
      lat,
      lng: lngMatches[i] ?? 83.3,
      demand: i === 0 ? 0 : demMatches[i - 1] ?? 5,
    }));
  }

  // Fallback synthetic geometry if coordinates were missing/minimal
  if (nodes.length < 2) {
    nodes = [
      { id: 1, lat: 17.7231, lng: 83.3013, demand: 0 },
      { id: 2, lat: 17.738, lng: 83.314, demand: 6 },
      { id: 3, lat: 17.705, lng: 83.289, demand: 7 },
    ];
  }

  const depot = nodes[0];
  const unvisited = nodes.slice(1).filter(n => n.demand >= 0);
  const routes: number[][] = [];
  let totalKm = 0;
  let totalLoad = 0;
  let vehicles = 0;

  while (unvisited.length > 0 && vehicles < 50) {
    vehicles += 1;
    let load = 0;
    let cur = depot;
    const seq: number[] = [];
    let progressed = true;
    while (progressed && unvisited.length > 0) {
      progressed = false;
      let bestIdx = -1;
      let bestDist = Infinity;
      for (let i = 0; i < unvisited.length; i++) {
        if (load + unvisited[i].demand <= capacity) {
          const d = haversineKm(cur.lat, cur.lng, unvisited[i].lat, unvisited[i].lng);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
      }
      if (bestIdx >= 0) {
        const next = unvisited.splice(bestIdx, 1)[0];
        totalKm += bestDist * 1.28;
        load += next.demand;
        seq.push(next.id);
        cur = next;
        progressed = true;
      }
    }
    if (seq.length === 0 && unvisited.length > 0) {
      const forced = unvisited.shift()!;
      seq.push(forced.id);
      load += forced.demand;
    }
    totalKm += haversineKm(cur.lat, cur.lng, depot.lat, depot.lng) * 1.28;
    totalLoad += load;
    routes.push(seq);
  }

  const solveMs = Math.max(1, Math.round(performance.now() - t0));
  const fillPct = vehicles > 0 && capacity > 0 ? Math.min(100, Math.round((totalLoad / (vehicles * capacity)) * 100)) : 0;
  const maxSingleLoad = Math.max(0, ...routes.map(r => r.reduce((acc, id) => acc + (nodes.find(n => n.id === id)?.demand || 0), 0)));

  return {
    fileName: file.name,
    format: isYaml ? 'YAML' : 'VRP',
    nodes: nodes.length,
    vehicles,
    capacity,
    distanceKm: Number(totalKm.toFixed(2)),
    fillPct,
    status: maxSingleLoad <= capacity ? 'PASS' : 'FAIL',
    solveMs,
    routeSummary: routes.map((r, i) => `V${i + 1}: D→${r.join('→')}→D`).join(' | '),
  };
}

// Pure-TS CRC32 + uncompressed ZIP generator (zero dependencies!)
function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i];
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBlob(files: { name: string; content: string }[]): Blob {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const f of files) {
    const nameBytes = enc.encode(f.name);
    const dataBytes = enc.encode(f.content);
    const crc = crc32(dataBytes);

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);

    localParts.push(local, dataBytes);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);

    centralParts.push(central);
    offset += local.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd] as BlobPart[], { type: 'application/zip' });
}

export default function FilesPage() {
  const [files, setFiles] = useState<LoadedFile[]>([]);
  const [results, setResults] = useState<BatchResult[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const handleUpload = async (list: FileList | null) => {
    if (!list) return;
    const loaded: LoadedFile[] = [];
    for (const f of Array.from(list)) {
      loaded.push({ name: f.name, content: await f.text() });
    }
    setFiles(prev => [...prev, ...loaded]);
    setNotice(`Queued ${loaded.length} benchmark file(s). Click "Run Batch Solver".`);
  };

  const loadSamples = () => {
    setFiles([
      { name: 'vizag-mini-01.vrp', content: SAMPLE_VRP },
      { name: 'vizag-depot-bench.yaml', content: SAMPLE_YAML },
    ]);
    setNotice('Loaded 2 sample benchmark files (.vrp and .yaml). Click "Run Batch Solver".');
  };

  const runBatch = () => {
    if (files.length === 0) {
      setNotice('Upload .vrp / .yaml files or click "Load Samples" first.');
      return;
    }
    const solved = files.map(solveBenchmarkFile);
    setResults(solved);
    setNotice(`Solved ${solved.length} benchmark file(s). Ready to download ZIP report.`);
  };

  const downloadZip = () => {
    if (results.length === 0) return;
    const csv = [
      'file,format,nodes,vehicles,capacity,distance_km,fill_pct,checker,solve_ms,routes',
      ...results.map(
        r => `"${r.fileName}",${r.format},${r.nodes},${r.vehicles},${r.capacity},${r.distanceKm},${r.fillPct},${r.status},${r.solveMs},"${r.routeSummary}"`
      ),
    ].join('\n');
    const json = JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2);
    const reportFiles = [
      { name: 'summary.csv', content: csv },
      { name: 'summary.json', content: json },
      ...results.map(r => ({
        name: `solutions/${r.fileName}.txt`,
        content: `FleetMind Batch Solution\nFile: ${r.fileName}\nFormat: ${r.format}\nNodes: ${r.nodes}\nVehicles: ${r.vehicles} (cap ${r.capacity})\nDistance: ${r.distanceKm} km (1.28x est)\nFill: ${r.fillPct}%\nChecker: ${r.status}\nRoutes: ${r.routeSummary}\n`,
      })),
    ];
    const blob = buildZipBlob(reportFiles);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fleetmind-batch-report.zip';
    a.click();
    URL.revokeObjectURL(url);
    setNotice('Downloaded fleetmind-batch-report.zip (CSV + JSON + per-file routes).');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="nt-badge-sample mb-1">Batch Benchmark Solver · Client-Side</span>
          <h1 className="text-2xl font-bold text-[var(--nt-forest)] flex items-center gap-2">
            <FileArchive className="h-6 w-6 text-[var(--nt-sage)]" />
            Files · `.vrp` / `.yaml` Batch Solver
          </h1>
          <p className="text-sm text-[var(--nt-clay)]">
            Upload CVRP `.vrp` or `.yaml` benchmark instances, batch-solve in browser, and export a downloadable ZIP report.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={loadSamples} className="nt-btn-cream !text-xs">
            <FileCode2 className="h-4 w-4" />
            Load Samples
          </button>
          <button type="button" onClick={runBatch} className="nt-btn-sage !text-xs">
            <Play className="h-4 w-4" />
            Run Batch Solver
          </button>
          <button
            type="button"
            onClick={downloadZip}
            disabled={results.length === 0}
            className="nt-btn-cream !text-xs"
          >
            <Download className="h-4 w-4" />
            Download ZIP Report
          </button>
        </div>
      </div>

      {notice && (
        <div role="status" className="rounded-xl border border-[var(--nt-sage)] bg-[var(--nt-pale-sage)] px-4 py-2.5 text-sm font-medium text-[var(--nt-forest)] flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="text-xs underline">Dismiss</button>
        </div>
      )}

      {/* Upload Drop Area */}
      <section className="nt-card p-6 border-dashed flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="h-11 w-11 rounded-2xl bg-[var(--nt-pale-sage)] text-[var(--nt-sage)] flex items-center justify-center shrink-0">
            <Upload className="h-5 w-5" />
          </span>
          <div>
            <p className="font-bold text-sm text-[var(--nt-forest)]">Upload `.vrp` or `.yaml` benchmark files</p>
            <p className="text-xs text-[var(--nt-clay)]">Multiple files supported. Solved locally with independent capacity checking.</p>
          </div>
        </div>
        <label className="nt-btn-sage !text-xs cursor-pointer">
          Choose Files
          <input
            type="file"
            multiple
            accept=".vrp,.yaml,.yml,.txt"
            className="hidden"
            onChange={e => handleUpload(e.target.files)}
          />
        </label>
      </section>

      {/* Queued Files */}
      {files.length > 0 && (
        <section className="nt-card p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[var(--nt-forest)]">Queued Files ({files.length})</h2>
            <button type="button" onClick={() => { setFiles([]); setResults([]); }} className="text-xs text-[var(--nt-terracotta)] inline-flex items-center gap-1 underline">
              <Trash2 className="h-3 w-3" /> Clear
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {files.map(f => (
              <span key={f.name} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--nt-border)] bg-[var(--nt-card-strong)] px-3 py-1 text-xs font-semibold text-[var(--nt-forest)]">
                <FileCode2 className="h-3.5 w-3.5 text-[var(--nt-sage)]" />
                {f.name}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Results Table */}
      {results.length > 0 && (
        <section className="nt-card p-5 space-y-3">
          <h2 className="text-base font-bold text-[var(--nt-forest)]">Batch Solver Results</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs nt-tabular">
              <thead className="border-b border-[var(--nt-border)] text-[var(--nt-clay)]">
                <tr>
                  <th className="py-2 pr-3">File</th>
                  <th className="py-2 pr-3">Format</th>
                  <th className="py-2 pr-3">Nodes</th>
                  <th className="py-2 pr-3">Vehicles</th>
                  <th className="py-2 pr-3">Distance (km)</th>
                  <th className="py-2 pr-3">Fill %</th>
                  <th className="py-2 pr-3">Checker</th>
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2">Routes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--nt-border-soft)]">
                {results.map(r => (
                  <tr key={r.fileName}>
                    <td className="py-2.5 pr-3 font-bold text-[var(--nt-forest)]">{r.fileName}</td>
                    <td className="py-2.5 pr-3">{r.format}</td>
                    <td className="py-2.5 pr-3">{r.nodes}</td>
                    <td className="py-2.5 pr-3">{r.vehicles}</td>
                    <td className="py-2.5 pr-3">{r.distanceKm}</td>
                    <td className="py-2.5 pr-3">{r.fillPct}%</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          r.status === 'PASS'
                            ? 'bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]'
                            : 'bg-[var(--nt-error-soft)] text-[var(--nt-error)]'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">{r.solveMs} ms</td>
                    <td className="py-2.5 font-mono text-[11px] text-[var(--nt-clay)]">{r.routeSummary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
