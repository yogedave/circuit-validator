"use client";

import { useState, useMemo } from "react";
import Link from "next/link";

// Conductor sizing volume coefficients (NEC Table 314.16(B))
const AWG_VOLUMES: Record<string, number> = {
  "18 AWG": 1.50,
  "16 AWG": 1.75,
  "14 AWG": 2.00,
  "12 AWG": 2.25,
  "10 AWG": 2.50,
  "8 AWG": 3.00,
  "6 AWG": 5.00,
};

// Standard metal box capacities (NEC Table 314.16(A))
const BOX_SIZES = [
  // Round/Octagonal
  { type: "Round/Octagonal", size: '4" x 1-1/4"', capacity: 12.5 },
  { type: "Round/Octagonal", size: '4" x 1-1/2"', capacity: 15.5 },
  { type: "Round/Octagonal", size: '4" x 2-1/8"', capacity: 21.5 },
  // Square
  { type: "Square", size: '4" x 1-1/4"', capacity: 18.0 },
  { type: "Square", size: '4" x 1-1/2"', capacity: 21.0 },
  { type: "Square", size: '4" x 2-1/8"', capacity: 30.3 },
  // Square (4-11/16")
  { type: "Square (4-11/16\")", size: '4-11/16" x 1-1/4"', capacity: 25.5 },
  { type: "Square (4-11/16\")", size: '4-11/16" x 1-1/2"', capacity: 29.5 },
  { type: "Square (4-11/16\")", size: '4-11/16" x 2-1/8"', capacity: 42.0 },
  // Device Box
  { type: "Device Box", size: '3" x 2" x 2"', capacity: 10.0 },
  { type: "Device Box", size: '3" x 2" x 2-1/4"', capacity: 10.5 },
  { type: "Device Box", size: '3" x 2" x 2-1/2"', capacity: 12.5 },
  { type: "Device Box", size: '3" x 2" x 2-3/4"', capacity: 14.0 },
  { type: "Device Box", size: '3" x 2" x 3-1/2"', capacity: 18.0 },
  // Handy Box
  { type: "Handy Box", size: '4" x 2-1/8" x 1-1/2"', capacity: 10.3 },
  { type: "Handy Box", size: '4" x 2-1/8" x 1-7/8"', capacity: 13.0 },
  { type: "Handy Box", size: '4" x 2-1/8" x 2-1/8"', capacity: 14.5 },
];

export default function BoxFillCalculator() {
  // Wires state count
  const [wires, setWires] = useState<Record<string, string>>({
    "18 AWG": "0",
    "16 AWG": "0",
    "14 AWG": "0",
    "12 AWG": "0",
    "10 AWG": "0",
    "8 AWG": "0",
    "6 AWG": "0",
  });
  
  const [hasClamps, setHasClamps] = useState<boolean>(false);
  const [hasSupports, setHasSupports] = useState<boolean>(false);
  const [numDevices, setNumDevices] = useState<string>("0");
  const [numGrounds, setNumGrounds] = useState<string>("0");
  const [largestGroundSize, setLargestGroundSize] = useState<string>("12 AWG");

  // Collapsible accordion states
  const [openPanels, setOpenPanels] = useState<Record<string, boolean>>({
    components: true,
    allowance: true,
    result: true,
  });

  const togglePanel = (panel: string) => {
    setOpenPanels((prev) => ({ ...prev, [panel]: !prev[panel] }));
  };

  const handleWireChange = (awg: string, val: string) => {
    // Restrict input to digits
    const cleaned = val.replace(/\D/g, "");
    setWires((prev) => ({ ...prev, [awg]: cleaned }));
  };

  const handleDeviceChange = (val: string) => {
    const cleaned = val.replace(/\D/g, "");
    setNumDevices(cleaned);
  };

  const handleGroundsChange = (val: string) => {
    const cleaned = val.replace(/\D/g, "");
    setNumGrounds(cleaned);
  };

  // Actions
  const handleReload = () => {
    // Standard default test case
    setWires({
      "18 AWG": "0",
      "16 AWG": "2",
      "14 AWG": "0",
      "12 AWG": "6",
      "10 AWG": "0",
      "8 AWG": "0",
      "6 AWG": "0",
    });
    setHasClamps(true);
    setHasSupports(false);
    setNumDevices("2");
    setNumGrounds("5");
    setLargestGroundSize("12 AWG");
  };

  const handleClear = () => {
    setWires({
      "18 AWG": "0",
      "16 AWG": "0",
      "14 AWG": "0",
      "12 AWG": "0",
      "10 AWG": "0",
      "8 AWG": "0",
      "6 AWG": "0",
    });
    setHasClamps(false);
    setHasSupports(false);
    setNumDevices("0");
    setNumGrounds("0");
    setLargestGroundSize("12 AWG");
  };

  // Perform Calculations
  const calculations = useMemo(() => {
    let totalWiresCount = 0;
    let conductorVolumeVal = 0;
    let largestConductorSizeStr = "";

    // Order of AWG sizes to evaluate largest conductor
    const awgOrder = ["6 AWG", "8 AWG", "10 AWG", "12 AWG", "14 AWG", "16 AWG", "18 AWG"];
    
    for (const size of awgOrder) {
      const count = parseInt(wires[size]) || 0;
      if (count > 0) {
        totalWiresCount += count;
        conductorVolumeVal += count * AWG_VOLUMES[size];
        if (!largestConductorSizeStr) {
          largestConductorSizeStr = size;
        }
      }
    }

    // Default to 12 AWG factor if no wires are present
    const largestFactor = largestConductorSizeStr ? AWG_VOLUMES[largestConductorSizeStr] : AWG_VOLUMES["12 AWG"];

    // 2. Clamps (1 allowance if internal clamps are present)
    const clampAllowanceVal = hasClamps ? 1 : 0;
    const clampVolumeVal = clampAllowanceVal * largestFactor;

    // 3. Support Fittings (1 allowance if studs/hickeys are present)
    const supportAllowanceVal = hasSupports ? 1 : 0;
    const supportVolumeVal = supportAllowanceVal * largestFactor;

    // 4. Devices (2 allowances per device yoke/strap)
    const devicesCount = parseInt(numDevices) || 0;
    const deviceAllowanceVal = 2 * devicesCount;
    const deviceVolumeVal = deviceAllowanceVal * largestFactor;

    // 5. Grounding conductors
    const groundsCount = parseInt(numGrounds) || 0;
    let groundAllowanceVal = 0;
    if (groundsCount > 0) {
      if (groundsCount <= 4) {
        groundAllowanceVal = 1.0;
      } else {
        groundAllowanceVal = 1.0 + (groundsCount - 4) * 0.25;
      }
    }
    const groundFactor = AWG_VOLUMES[largestGroundSize];
    const groundVolumeVal = groundAllowanceVal * groundFactor;

    // Totals
    const totalAllowanceVal = totalWiresCount + clampAllowanceVal + supportAllowanceVal + deviceAllowanceVal + groundAllowanceVal;
    const totalVolumeVal = conductorVolumeVal + clampVolumeVal + supportVolumeVal + deviceVolumeVal + groundVolumeVal;

    // Recommended Enclosures
    const recommendedEnclosuresList = BOX_SIZES.filter((box) => box.capacity >= totalVolumeVal);

    // Group recommendations by type
    const groupedRecommendations: Record<string, typeof BOX_SIZES> = {};
    for (const box of recommendedEnclosuresList) {
      if (!groupedRecommendations[box.type]) {
        groupedRecommendations[box.type] = [];
      }
      groupedRecommendations[box.type].push(box);
    }

    // Smallest recommended box for each type
    const bestBoxes = Object.keys(groupedRecommendations).map((type) => {
      const sorted = [...groupedRecommendations[type]].sort((a, b) => a.capacity - b.capacity);
      return sorted[0];
    });

    return {
      totalWires: totalWiresCount,
      conductorVolume: conductorVolumeVal,
      largestConductorSize: largestConductorSizeStr || "None",
      clampAllowance: clampAllowanceVal,
      clampVolume: clampVolumeVal,
      supportAllowance: supportAllowanceVal,
      supportVolume: supportVolumeVal,
      deviceAllowance: deviceAllowanceVal,
      deviceVolume: deviceVolumeVal,
      groundAllowance: groundAllowanceVal,
      groundVolume: groundVolumeVal,
      totalAllowance: totalAllowanceVal,
      totalVolume: totalVolumeVal,
      bestBoxes,
      allQualifying: recommendedEnclosuresList,
    };
  }, [wires, hasClamps, hasSupports, numDevices, numGrounds, largestGroundSize]);

  return (
    <main className="min-h-screen bg-[#F0F2F5] p-6 text-slate-800 font-sans">
      <div className="mx-auto max-w-4xl">
        {/* Navigation Bar */}
        <div className="mb-6 flex justify-between items-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50 transition duration-150 shadow-sm"
          >
            ← Back to XML Validator
          </Link>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Box Fill Calculator
          </h1>
        </div>

        <div className="space-y-6">
          
          {/* ACCORDION 1: Components and details */}
          <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
            <button
              onClick={() => togglePanel("components")}
              className="w-full flex items-center justify-between p-5 font-bold text-lg text-slate-800 hover:bg-slate-50 transition duration-150 border-b border-slate-100"
            >
              <div className="flex items-center gap-3">
                <svg
                  className={`w-5 h-5 text-slate-500 transition-transform duration-200 ${
                    openPanels.components ? "transform rotate-180" : ""
                  }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                </svg>
                <span>Components and details</span>
              </div>
            </button>
            
            {openPanels.components && (
              <div className="p-6 space-y-6">
                
                {/* Wires Input Grid */}
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3.5">
                    Conductor Wires
                  </h3>
                  <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
                    {Object.keys(wires).map((awg) => (
                      <div key={awg} className="flex flex-col gap-1.5 p-3.5 bg-slate-50 rounded-lg border border-slate-200">
                        <label className="text-xs font-semibold text-slate-500">
                          {awg}
                        </label>
                        <input
                          type="text"
                          value={wires[awg]}
                          onChange={(e) => handleWireChange(awg, e.target.value)}
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-bold focus:border-indigo-500 focus:outline-none shadow-inner"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Additional details */}
                <div className="grid gap-6 md:grid-cols-2 border-t border-slate-100 pt-6">
                  
                  {/* Clamps & Supports */}
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                      Clamps & Support Fittings
                    </h3>
                    <div className="flex flex-col gap-3">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={hasClamps}
                          onChange={(e) => setHasClamps(e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="text-sm font-semibold text-slate-700">
                          Internal cable clamps present?
                        </span>
                      </label>
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={hasSupports}
                          onChange={(e) => setHasSupports(e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="text-sm font-semibold text-slate-700">
                          Luminaire studs or hickeys present?
                        </span>
                      </label>
                    </div>
                  </div>

                  {/* Devices & Grounds */}
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                      Devices & Grounding
                    </h3>
                    
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-semibold text-slate-500">
                          Number of devices
                        </label>
                        <input
                          type="text"
                          value={numDevices}
                          onChange={(e) => handleDeviceChange(e.target.value)}
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-bold focus:border-indigo-500 focus:outline-none shadow-inner"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-semibold text-slate-500">
                          Number of grounding conductors
                        </label>
                        <input
                          type="text"
                          value={numGrounds}
                          onChange={(e) => handleGroundsChange(e.target.value)}
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-bold focus:border-indigo-500 focus:outline-none shadow-inner"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5 sm:col-span-2">
                        <label className="text-xs font-semibold text-slate-500">
                          Largest grounding wire size
                        </label>
                        <select
                          value={largestGroundSize}
                          onChange={(e) => setLargestGroundSize(e.target.value)}
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold focus:border-indigo-500 focus:outline-none shadow-sm"
                        >
                          {Object.keys(AWG_VOLUMES).map((awg) => (
                            <option key={awg} value={awg}>
                              {awg} ({AWG_VOLUMES[awg].toFixed(2)} in³)
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                  </div>

                </div>

              </div>
            )}
          </div>

          {/* ACCORDION 2: Total volume allowance */}
          <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
            <button
              onClick={() => togglePanel("allowance")}
              className="w-full flex items-center justify-between p-5 font-bold text-lg text-slate-800 hover:bg-slate-50 transition duration-150 border-b border-slate-100"
            >
              <div className="flex items-center gap-3">
                <svg
                  className={`w-5 h-5 text-slate-500 transition-transform duration-200 ${
                    openPanels.allowance ? "transform rotate-180" : ""
                  }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                </svg>
                <span>Total volume allowance</span>
              </div>
            </button>
            
            {openPanels.allowance && (
              <div className="p-6">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider text-xs">
                        <th className="py-3 px-4">Component</th>
                        <th className="py-3 px-4 text-center">Allowance Qty</th>
                        <th className="py-3 px-4 text-right">Volume Needed (in³)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                      <tr>
                        <td className="py-3 px-4">
                          Conductors (total {calculations.totalWires} wires, largest {calculations.largestConductorSize})
                        </td>
                        <td className="py-3 px-4 text-center">{calculations.totalWires.toFixed(2)}</td>
                        <td className="py-3 px-4 text-right font-bold text-slate-800">
                          {calculations.conductorVolume.toFixed(2)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 px-4">Internal Clamps</td>
                        <td className="py-3 px-4 text-center">{calculations.clampAllowance.toFixed(2)}</td>
                        <td className="py-3 px-4 text-right font-bold text-slate-800">
                          {calculations.clampVolume.toFixed(2)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 px-4">Support Fittings</td>
                        <td className="py-3 px-4 text-center">{calculations.supportAllowance.toFixed(2)}</td>
                        <td className="py-3 px-4 text-right font-bold text-slate-800">
                          {calculations.supportVolume.toFixed(2)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 px-4">Device Yokes / Straps</td>
                        <td className="py-3 px-4 text-center">{calculations.deviceAllowance.toFixed(2)}</td>
                        <td className="py-3 px-4 text-right font-bold text-slate-800">
                          {calculations.deviceVolume.toFixed(2)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 px-4">
                          Grounding Conductors (total {numGrounds} grounds, largest {largestGroundSize})
                        </td>
                        <td className="py-3 px-4 text-center">{calculations.groundAllowance.toFixed(2)}</td>
                        <td className="py-3 px-4 text-right font-bold text-slate-800">
                          {calculations.groundVolume.toFixed(2)}
                        </td>
                      </tr>
                      <tr className="bg-slate-50 font-bold text-slate-900 border-t border-slate-200">
                        <td className="py-3.5 px-4 text-base">Total Volume Allowance Needed</td>
                        <td className="py-3.5 px-4 text-center text-base">{calculations.totalAllowance.toFixed(2)}</td>
                        <td className="py-3.5 px-4 text-right text-base text-indigo-600 font-extrabold">
                          {calculations.totalVolume.toFixed(2)} in³
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* ACCORDION 3: Final result */}
          <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
            <button
              onClick={() => togglePanel("result")}
              className="w-full flex items-center justify-between p-5 font-bold text-lg text-slate-800 hover:bg-slate-50 transition duration-150 border-b border-slate-100"
            >
              <div className="flex items-center gap-3">
                <svg
                  className={`w-5 h-5 text-slate-500 transition-transform duration-200 ${
                    openPanels.result ? "transform rotate-180" : ""
                  }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                </svg>
                <span>Final result</span>
              </div>
            </button>
            
            {openPanels.result && (
              <div className="p-6 space-y-6">
                
                {/* Result Volume Display */}
                <div className="flex flex-col sm:flex-row justify-between items-center bg-indigo-50 border border-indigo-200 rounded-xl p-5 gap-4">
                  <div>
                    <h4 className="text-indigo-900 font-bold text-base">
                      Total Box Fill Volume Required
                    </h4>
                    <p className="text-xs text-indigo-700 mt-1 font-medium">
                      Determined based on NEC® Article 314.16 guidelines.
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-3xl font-extrabold text-indigo-800">
                      {calculations.totalVolume.toFixed(2)} in³
                    </span>
                    <span className="text-slate-500 font-semibold text-sm ml-2">
                      ({(calculations.totalVolume * 16.387).toFixed(1)} cm³)
                    </span>
                  </div>
                </div>

                {/* Box selection recommendations */}
                <div className="space-y-4">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                    Recommended Box Sizes (Smallest that fits)
                  </h3>
                  
                  {calculations.totalVolume === 0 ? (
                    <p className="text-sm font-medium text-slate-400">
                      Please enter conductors or details to see recommended box sizes.
                    </p>
                  ) : calculations.bestBoxes.length > 0 ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                      {calculations.bestBoxes.map((box) => (
                        <div key={box.size + box.type} className="flex justify-between items-center p-4 border border-slate-200 rounded-lg bg-slate-50 hover:bg-slate-100 transition duration-150">
                          <div>
                            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400 block mb-0.5">
                              {box.type}
                            </span>
                            <span className="text-sm font-bold text-slate-700">
                              {box.size}
                            </span>
                          </div>
                          <div className="text-right font-extrabold text-indigo-600 text-sm">
                            {box.capacity.toFixed(1)} in³
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800 font-bold">
                      ⚠ Total volume exceeds maximum standard metal box capacity. A custom enclosure or multiple boxes must be used.
                    </div>
                  )}
                </div>

              </div>
            )}
          </div>

          {/* Action buttons footer */}
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
            <button
              onClick={handleReload}
              className="w-full sm:w-auto rounded-lg bg-slate-800 hover:bg-slate-700 px-6 py-2.5 text-sm font-bold text-white shadow transition duration-150"
            >
              Reload calculator
            </button>
            <button
              onClick={handleClear}
              className="w-full sm:w-auto rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-6 py-2.5 text-sm font-bold text-slate-700 shadow-sm transition duration-150"
            >
              Clear all changes
            </button>
          </div>

        </div>
      </div>
    </main>
  );
}
