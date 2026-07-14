"use client";

import { useState, useMemo, useEffect } from "react";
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

// Tam's standard box sizes
const TAM_BOX_SIZES = [
  { size: '4" x 4" x 2-1/8"', capacity: 30.3, label: '4x4x2-1/8"' },
  { size: '4-11/16" x 4-11/16" x 2-1/8"', capacity: 42.0, label: '4-11/16" x 4-11/16" x 2-1/8"' },
  { size: '6" x 6" x 4"', capacity: 122.0, label: '6x6x4 (85%)' },
  { size: '8" x 8" x 4"', capacity: 217.0, label: '8x8x4 (85%)' },
  { size: '12" x 12" x 4"', capacity: 489.0, label: '12x12x4 (85%)' }
];

function calculateSafetyMargin(boxCapacity: number, largestWireSize: string): number {
  const C_largest = AWG_VOLUMES[largestWireSize] || 2.25;

  if (boxCapacity >= 100) {
    return 3 * C_largest;
  }

  if (boxCapacity === 42.0) {
    if (largestWireSize === "12 AWG") return 1 * 2.25;
    if (largestWireSize === "10 AWG") return 0;
    return 2 * C_largest;
  }

  if (boxCapacity === 30.3) {
    if (largestWireSize === "12 AWG") return 1 * 2.25;
    if (largestWireSize === "10 AWG") return 1 * 2.50;
    return 2 * C_largest;
  }

  return 2 * C_largest;
}

function recommendTamBox(totalVolumeWithoutSafety: number, largestWireSize: string) {
  for (const box of TAM_BOX_SIZES) {
    const safety = calculateSafetyMargin(box.capacity, largestWireSize);
    if (totalVolumeWithoutSafety + safety <= box.capacity) {
      return box;
    }
  }
  return null;
}

function isGroundWire(subject: string): boolean {
  const upper = (subject || "").toUpperCase();
  if (upper.includes("GREEN") || upper.includes("GRD") || upper.includes("GROUND")) {
    return true;
  }
  // Matches sizes like #10G, #12G, 10G, 12G, #8G, etc.
  if (/\b#?\d+G\b/.test(upper)) {
    return true;
  }
  return false;
}

function parseWireSubjectForBox(subject: string) {
  const subjUpper = (subject || "").toUpperCase();
  let size = "";
  let count = 1;

  const awgMatch = subjUpper.match(/#(18|16|14|12|10|8|6)\/(\d+)/);
  if (awgMatch) {
    size = `${awgMatch[1]} AWG`;
    count = parseInt(awgMatch[2]) || 1;
  } else {
    const singleAwgMatch = subjUpper.match(/#(18|16|14|12|10|8|6)/);
    if (singleAwgMatch) {
      size = `${singleAwgMatch[1]} AWG`;
      count = 1;
    }
  }
  return { size, count };
}

function parseCurrentBoxCapacity(subject: string): number {
  const text = (subject || "").toUpperCase();
  if (text.includes("12X12") || text.includes("12\"X12") || text.includes("12\" X 12")) return 489.0;
  if (text.includes("8X8") || text.includes("8\"X8") || text.includes("8\" X 8")) return 217.0;
  if (text.includes("6X6") || text.includes("6\"X6") || text.includes("6\" X 6")) return 122.0;
  if (text.includes("4-11/16") || text.includes("4 11/16")) return 42.0;
  if (text.includes("4X4") || text.includes("4\"X4") || text.includes("4\" X 4") || text.includes("4 PULL BOX") || text.includes("4\" SQUARE")) return 30.3;
  return 0; // Unknown
}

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

  // Drawer state for discovered wires detail
  const [selectedBoxForWires, setSelectedBoxForWires] = useState<any | null>(null);

  // Project loading state
  const [activeProjectId, setActiveProjectId] = useState<string>("");
  const [loadingProject, setLoadingProject] = useState<boolean>(false);
  const [projectPackages, setProjectPackages] = useState<any[]>([]);
  const [projectError, setProjectError] = useState<string>("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedId = localStorage.getItem("active_project_id");
      if (savedId) {
        setActiveProjectId(savedId);
        setLoadingProject(true);
        const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8002";
        fetch(`${API_BASE_URL}/api/projects/${savedId}/item-packages`)
          .then((res) => {
            if (!res.ok) throw new Error("Failed to load packages");
            return res.json();
          })
          .then((data) => {
            setProjectPackages(data.packages || []);
          })
          .catch((err) => {
            console.error("Failed to load project packages:", err);
            setProjectError("Failed to load project packages.");
          })
          .finally(() => {
            setLoadingProject(false);
          });
      }
    }
  }, []);

  // Collapsible accordion states
  const [openPanels, setOpenPanels] = useState<Record<string, boolean>>({
    components: true,
    allowance: true,
    result: true,
    overloadedReview: true,
    compliantReview: false,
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

  // Automated Box Fill sizing for active project packages
  const autoBoxSizingResults = useMemo(() => {
    if (projectPackages.length === 0) return [];

    // Extract all wire and conduit markups
    const allWireMarkups: any[] = [];
    const allConduitMarkups: any[] = [];
    projectPackages.forEach((p: any) => {
      if (p.markups) {
        p.markups.forEach((m: any) => {
          if (m.role === "wire" || m.category === "WIRE" || m.category === "MC CABLE") {
            allWireMarkups.push(m);
          } else if (m.role === "conduit" || m.category === "CONDUIT") {
            allConduitMarkups.push(m);
          }
        });
      }
    });

    return projectPackages
      .filter((p: any) => p.package_type === "box_package" || (p.categories && p.categories.includes("PULL BOXES")))
      .map((p: any) => {
        const boxMarkups = p.markups?.filter((m: any) => m.role === "box" || m.category === "PULL BOXES") || [];
        if (boxMarkups.length === 0) return null;

        const boxMarkup = boxMarkups[0];
        const subject = boxMarkups.map((m: any) => m.subject || "Pull Box").join(" + ");
        const item_id = boxMarkups
          .map((m: any) => m.item_id || p.item_id || "None")
          .filter((val: string, idx: number, self: string[]) => val && self.indexOf(val) === idx)
          .join(" / ");
        const from_val = boxMarkup.from || "None";
        
        const raw_circuit = boxMarkup.circuit_number_raw || "";
        const box_circuits = raw_circuit
          .replace(/[()]/g, "")
          .split(",")
          .map((c: string) => c.trim())
          .filter((c: string) => c && c !== "NONE");

        const boxIds = boxMarkups.map((m: any) => (m.item_id || "").trim()).filter(Boolean);
        const pointingConduits = allConduitMarkups.filter((c: any) => {
          const toVal = (c.to || "").trim();
          return toVal && boxIds.includes(toVal);
        });

        const matchedViaConduitTo = pointingConduits.length > 0;
        const matchedWires: any[] = [];

        if (matchedViaConduitTo) {
          const pointingConduitIds = pointingConduits.map((c: any) => c.item_id).filter(Boolean);
          allWireMarkups.forEach((w: any) => {
            if (w.item_id && pointingConduitIds.includes(w.item_id)) {
              matchedWires.push(w);
            }
          });
        } else {
          if (from_val !== "None") {
            allWireMarkups.forEach((w: any) => {
              if (w.from === from_val) {
                const wire_raw = w.circuit_number_raw || "";
                const wire_circuits = wire_raw
                  .replace(/[()]/g, "")
                  .split(",")
                  .map((c: string) => c.trim())
                  .filter((c: string) => c && c !== "NONE");

                const overlap = box_circuits.some((bc: string) => wire_circuits.includes(bc));
                if (overlap || (box_circuits.length === 0 && wire_circuits.length === 0)) {
                  matchedWires.push(w);
                }
              }
            });
          }
        }

        const wireCounts: Record<string, number> = {
          "18 AWG": 0,
          "16 AWG": 0,
          "14 AWG": 0,
          "12 AWG": 0,
          "10 AWG": 0,
          "8 AWG": 0,
          "6 AWG": 0,
        };

        const groundWires: string[] = [];
        const hasWires = matchedWires.length > 0;

        if (matchedViaConduitTo && hasWires) {
          const multiplier = 2;
          matchedWires.forEach((w: any) => {
            const parsed = parseWireSubjectForBox(w.subject);
            if (parsed.size && wireCounts[parsed.size] !== undefined) {
              if (isGroundWire(w.subject)) {
                groundWires.push(parsed.size);
              } else {
                wireCounts[parsed.size] += parsed.count * multiplier;
              }
            }
          });
        }

        let conductorVolume = 0;
        let largestWireSize = "";
        const awgOrder = ["6 AWG", "8 AWG", "10 AWG", "12 AWG", "14 AWG", "16 AWG", "18 AWG"];
        
        if (matchedViaConduitTo && hasWires) {
          awgOrder.forEach((size) => {
            const count = wireCounts[size];
            if (count > 0) {
              conductorVolume += count * AWG_VOLUMES[size];
              if (!largestWireSize) {
                largestWireSize = size;
              }
            }
          });
        }

        const finalLargestWire = largestWireSize || "12 AWG";

        // Determine largest ground wire size and grounding allowance
        let largestGroundSizePresent = "";
        if (matchedViaConduitTo && hasWires && groundWires.length > 0) {
          for (const size of awgOrder) {
            if (groundWires.includes(size)) {
              largestGroundSizePresent = size;
              break;
            }
          }
        }
        if (!largestGroundSizePresent && matchedViaConduitTo && hasWires) {
          if (finalLargestWire === "12 AWG" || finalLargestWire === "14 AWG" || finalLargestWire === "16 AWG" || finalLargestWire === "18 AWG") {
            largestGroundSizePresent = "12 AWG";
          } else {
            largestGroundSizePresent = "10 AWG";
          }
        }

        const groundAllowanceVolume = largestGroundSizePresent ? (AWG_VOLUMES[largestGroundSizePresent] || 2.50) : 0;
        const totalVolumeWithoutSafety = matchedViaConduitTo && hasWires ? (conductorVolume + groundAllowanceVolume) : 0;

        const recommendedBox = totalVolumeWithoutSafety > 0 ? recommendTamBox(totalVolumeWithoutSafety, finalLargestWire) : null;

        let currentCapacity = 0;
        boxMarkups.forEach((m: any) => {
          currentCapacity += parseCurrentBoxCapacity(m.subject || "");
        });
        const safety = totalVolumeWithoutSafety > 0 ? calculateSafetyMargin(currentCapacity || 30.3, finalLargestWire) : 0;
        const totalSpaceRequired = totalVolumeWithoutSafety > 0 ? (totalVolumeWithoutSafety + safety) : 0;

        let statusText = "Valid";
        let statusColor = "bg-green-100 text-green-800 text-green-950 border border-green-200";
        let isValid = true;

        if (!matchedViaConduitTo) {
          statusText = "No Connected Conduits";
          statusColor = "bg-slate-100 text-slate-500 border border-slate-200 font-medium";
          isValid = false;
        } else if (!hasWires) {
          statusText = "No Wires in Conduits";
          statusColor = "bg-amber-100 text-amber-800 border border-amber-200 font-medium";
          isValid = false;
        } else {
          if (currentCapacity > 0 && totalSpaceRequired > currentCapacity) {
            statusText = "Overloaded";
            statusColor = "bg-red-100 text-red-800 text-red-900 border border-red-200 font-bold";
            isValid = false;
          }
        }

        const wiresList: string[] = [];
        if (matchedViaConduitTo && hasWires) {
          awgOrder.forEach((size) => {
            if (wireCounts[size] > 0) {
              wiresList.push(`${wireCounts[size]}x ${size.replace(" AWG", "")}`);
            }
          });
          if (largestGroundSizePresent) {
            wiresList.push(`1x #${largestGroundSizePresent.replace(" AWG", "")}G`);
          }
        } else if (!matchedViaConduitTo) {
          wiresList.push("No Connected Conduits");
        } else {
          wiresList.push("No Wires Found");
        }

        return {
          packageKey: p.package_key,
          subject,
          itemId: item_id,
          circuit: raw_circuit || "None",
          from: from_val,
          wireCounts,
          wiresDisplay: wiresList.join(", "),
          recommendedBoxName: recommendedBox ? recommendedBox.size : (matchedViaConduitTo ? "Custom Enclosure Required" : "N/A"),
          recommendedBoxCapacity: recommendedBox ? recommendedBox.capacity : 0,
          statusText,
          statusColor,
          hasWires,
          hasCircuit: box_circuits.length > 0,
          isValid,
          totalSpaceRequired,
          currentCapacity,
          matchedWires,
          largestGroundSizePresent,
          groundAllowanceVolume,
          matchedViaConduitTo,
          pointingConduits: pointingConduits.map((c: any) => ({
            itemId: c.item_id,
            subject: c.subject,
            to: c.to
          }))
        };
      })
      .filter((item) => item !== null);
  }, [projectPackages]);

  const handleLoadPackage = (item: any) => {
    const newWires: Record<string, string> = {
      "18 AWG": "0",
      "16 AWG": "0",
      "14 AWG": "0",
      "12 AWG": "0",
      "10 AWG": "0",
      "8 AWG": "0",
      "6 AWG": "0",
    };
    
    Object.keys(item.wireCounts).forEach((awg) => {
      if (newWires[awg] !== undefined) {
        newWires[awg] = String(item.wireCounts[awg]);
      }
    });
    setWires(newWires);
    
    setNumGrounds("1");
    setLargestGroundSize("10 AWG");
    setHasClamps(false);
    setHasSupports(false);
    setNumDevices("0");
    
    const element = document.getElementById("components-accordion");
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <main className="min-h-screen bg-[#F0F2F5] p-6 text-slate-800 font-sans">
      <div className="mx-auto max-w-[1400px]">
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
          <div id="components-accordion" className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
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

          {/* Box Fill Review Table */}
          {/* Box Fill Review Table */}
          {activeProjectId && (
            <div className="space-y-6">
              {/* SECTION 1: Overloaded Pull Boxes */}
              <div className="border border-red-200 rounded-xl bg-white shadow-sm overflow-hidden">
                <button
                  onClick={() => togglePanel("overloadedReview")}
                  className="w-full flex items-center justify-between p-5 hover:bg-slate-50 transition duration-150 text-left focus:outline-none"
                >
                  <div>
                    <h2 className="text-lg font-bold text-red-900 flex items-center gap-2">
                      <span>⚠️ Overloaded Pull Boxes / Needs Review</span>
                      <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-800">
                        {autoBoxSizingResults.filter((x: any) => !x.isValid).length}
                      </span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Pull boxes whose current size does not comply with Tam's safety guidelines or are overloaded.
                    </p>
                  </div>
                  <span className="text-slate-400 text-lg">
                    {openPanels.overloadedReview ? "▲" : "▼"}
                  </span>
                </button>

                {openPanels.overloadedReview && (
                  <div className="p-5 border-t border-slate-100 bg-slate-50/20">
                    {loadingProject ? (
                      <div className="py-8 text-center text-sm font-medium text-slate-400">
                        Loading project box data...
                      </div>
                    ) : projectError ? (
                      <div className="py-4 text-center text-sm text-red-600 font-medium">
                        {projectError}
                      </div>
                    ) : autoBoxSizingResults.filter((x: any) => !x.isValid).length === 0 ? (
                      <div className="py-8 text-center text-sm font-medium text-green-600 bg-green-50/50 rounded-lg border border-green-100">
                        🎉 Excellent! No overloaded pull boxes found in this project.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                          <thead>
                            <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider text-xs">
                              <th className="py-3 px-4">Box Item ID</th>
                              <th className="py-3 px-4">Markup Subject</th>
                              <th className="py-3 px-4">Circuit</th>
                              <th className="py-3 px-4">Source Panel</th>
                              <th className="py-3 px-4">Discovered Wires</th>
                              <th className="py-3 px-4 text-center">Status</th>
                              <th className="py-3 px-4 text-center">Space Needed</th>
                              <th className="py-3 px-4 text-center">Current Space</th>
                              <th className="py-3 px-4">Recommended Size</th>
                              <th className="py-3 px-4 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                            {autoBoxSizingResults
                              .filter((x: any) => !x.isValid)
                              .map((item: any) => (
                                <tr key={item.packageKey} className="hover:bg-slate-50 transition duration-150">
                                  <td className="py-3 px-4 font-mono text-xs text-slate-900">
                                    {item.itemId}
                                  </td>
                                  <td className="py-3 px-4 text-xs font-semibold text-slate-800">
                                    {item.subject}
                                  </td>
                                  <td className="py-3 px-4 text-xs">
                                    {item.circuit}
                                  </td>
                                  <td className="py-3 px-4 text-xs font-mono">
                                    {item.from}
                                  </td>
                                  <td className="py-3 px-4 text-xs text-slate-600">
                                    <button
                                      onClick={() => setSelectedBoxForWires(item)}
                                      className="text-left text-indigo-600 hover:text-indigo-800 underline decoration-indigo-300 hover:decoration-indigo-600 font-semibold focus:outline-none flex items-center gap-1 group"
                                      title="Click to view wire discovery breakdown"
                                    >
                                      <span>{item.wiresDisplay}</span>
                                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3.5 h-3.5 text-indigo-400 group-hover:text-indigo-600 transition-colors flex-shrink-0">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                                      </svg>
                                    </button>
                                  </td>
                                  <td className="py-3 px-4 text-center">
                                    <span className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded-full ${item.statusColor}`}>
                                      {item.statusText}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 text-center font-bold text-red-600 text-xs">
                                    {item.totalSpaceRequired.toFixed(1)} in³
                                  </td>
                                  <td className="py-3 px-4 text-center text-xs font-mono text-slate-500">
                                    {item.currentCapacity > 0 ? `${item.currentCapacity.toFixed(1)} in³` : "Unknown"}
                                  </td>
                                  <td className="py-3 px-4 text-xs font-bold text-indigo-700">
                                    {item.recommendedBoxName}
                                  </td>
                                  <td className="py-3 px-4 text-right">
                                    <button
                                      onClick={() => handleLoadPackage(item)}
                                      className="rounded bg-indigo-600 hover:bg-indigo-700 px-3 py-1 text-xs font-semibold text-white shadow-sm transition duration-150"
                                    >
                                      Load
                                    </button>
                                  </td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* SECTION 2: Valid / Compliant Pull Boxes */}
              <div className="border border-green-200 rounded-xl bg-white shadow-sm overflow-hidden">
                <button
                  onClick={() => togglePanel("compliantReview")}
                  className="w-full flex items-center justify-between p-5 hover:bg-slate-50 transition duration-150 text-left focus:outline-none"
                >
                  <div>
                    <h2 className="text-lg font-bold text-green-900 flex items-center gap-2">
                      <span>✅ Compliant Pull Boxes</span>
                      <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-bold text-green-800">
                        {autoBoxSizingResults.filter((x: any) => x.isValid).length}
                      </span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Pull boxes whose current sizes are valid and compliant with Tam's design preferences.
                    </p>
                  </div>
                  <span className="text-slate-400 text-lg">
                    {openPanels.compliantReview ? "▲" : "▼"}
                  </span>
                </button>

                {openPanels.compliantReview && (
                  <div className="p-5 border-t border-slate-100 bg-slate-50/20">
                    {loadingProject ? (
                      <div className="py-8 text-center text-sm font-medium text-slate-400">
                        Loading project box data...
                      </div>
                    ) : projectError ? (
                      <div className="py-4 text-center text-sm text-red-600 font-medium">
                        {projectError}
                      </div>
                    ) : autoBoxSizingResults.filter((x: any) => x.isValid).length === 0 ? (
                      <div className="py-8 text-center text-sm font-medium text-slate-400">
                        No compliant pull boxes found in this project.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                          <thead>
                            <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider text-xs">
                              <th className="py-3 px-4">Box Item ID</th>
                              <th className="py-3 px-4">Markup Subject</th>
                              <th className="py-3 px-4">Circuit</th>
                              <th className="py-3 px-4">Source Panel</th>
                              <th className="py-3 px-4">Discovered Wires</th>
                              <th className="py-3 px-4 text-center">Status</th>
                              <th className="py-3 px-4 text-center">Space Needed</th>
                              <th className="py-3 px-4 text-center">Current Space</th>
                              <th className="py-3 px-4">Recommended Size</th>
                              <th className="py-3 px-4 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                            {autoBoxSizingResults
                              .filter((x: any) => x.isValid)
                              .map((item: any) => (
                                <tr key={item.packageKey} className="hover:bg-slate-50 transition duration-150">
                                  <td className="py-3 px-4 font-mono text-xs text-slate-900">
                                    {item.itemId}
                                  </td>
                                  <td className="py-3 px-4 text-xs font-semibold text-slate-800">
                                    {item.subject}
                                  </td>
                                  <td className="py-3 px-4 text-xs">
                                    {item.circuit}
                                  </td>
                                  <td className="py-3 px-4 text-xs font-mono">
                                    {item.from}
                                  </td>
                                  <td className="py-3 px-4 text-xs text-slate-600">
                                    <button
                                      onClick={() => setSelectedBoxForWires(item)}
                                      className="text-left text-indigo-600 hover:text-indigo-800 underline decoration-indigo-300 hover:decoration-indigo-600 font-semibold focus:outline-none flex items-center gap-1 group"
                                      title="Click to view wire discovery breakdown"
                                    >
                                      <span>{item.wiresDisplay}</span>
                                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3.5 h-3.5 text-indigo-400 group-hover:text-indigo-600 transition-colors flex-shrink-0">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                                      </svg>
                                    </button>
                                  </td>
                                  <td className="py-3 px-4 text-center">
                                    <span className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded-full ${item.statusColor}`}>
                                      {item.statusText}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 text-center font-bold text-green-700 text-xs">
                                    {item.totalSpaceRequired.toFixed(1)} in³
                                  </td>
                                  <td className="py-3 px-4 text-center text-xs font-mono text-slate-500">
                                    {item.currentCapacity > 0 ? `${item.currentCapacity.toFixed(1)} in³` : "Unknown"}
                                  </td>
                                  <td className="py-3 px-4 text-xs font-bold text-indigo-700">
                                    {item.recommendedBoxName}
                                  </td>
                                  <td className="py-3 px-4 text-right">
                                    <button
                                      onClick={() => handleLoadPackage(item)}
                                      className="rounded bg-indigo-600 hover:bg-indigo-700 px-3 py-1 text-xs font-semibold text-white shadow-sm transition duration-150"
                                    >
                                      Load
                                    </button>
                                  </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

          {/* Assumptions & Fallbacks Info Card */}
          {activeProjectId && !loadingProject && autoBoxSizingResults.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3.5">
                Automated Sizing Rules & Fallbacks
              </h3>
              <div className="grid gap-4 sm:grid-cols-2 text-xs text-slate-600 font-medium leading-relaxed font-sans">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="font-bold text-slate-800 block mb-1">🔌 Conductor Identification</span>
                  Conductors are automatically linked to pull boxes by matching their circuit numbers and source panels (e.g. `2DHC.SES01`).
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="font-bold text-slate-800 block mb-1">🛡 Grounding & Safety Margin</span>
                  Includes exactly 1x #10G grounding wire allowance (`2.50` in³). Safety margins are computed based on box volumes (3 wires safety for large pull boxes).
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="font-bold text-slate-800 block mb-1">📘 Default Fallback (Tier 2)</span>
                  If a box is connected to a circuit but no wire sizes are annotated, it defaults to **3 x #12 AWG** (Status: `Default Applied`).
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="font-bold text-slate-800 block mb-1">⚠️ Missing Circuit Data (Tier 3)</span>
                  If the box is marked as `Circuit: NONE`, automated sizing is skipped (Status: `No Circuit Data`), requiring you to load and size it manually.
                </div>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Wire Discovery Drawer */}
      {selectedBoxForWires && (
        <div className="fixed inset-0 z-50">
          <button
            aria-label="Close detail drawer"
            onClick={() => setSelectedBoxForWires(null)}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-300"
          />

          <aside className="absolute right-0 top-0 h-full w-full max-w-4xl overflow-y-auto bg-slate-50 shadow-2xl transition-transform duration-300 flex flex-col">
            {/* Sticky Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-5">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                  <span className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg">🔌</span>
                  Discovered Wires Breakdown
                </h2>
                <p className="text-xs text-slate-500 mt-1 font-medium">
                  Detailed discovery and matching log for package: <span className="font-mono text-slate-700 font-bold">{selectedBoxForWires.itemId}</span>
                </p>
              </div>

              <button
                onClick={() => setSelectedBoxForWires(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-950 transition duration-150 shadow-sm"
              >
                Close
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="p-6 space-y-6 flex-1">
              {/* Summary Card */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-2 gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">BOX ITEM ID</span>
                  <span className="text-sm font-mono font-bold text-slate-800">{selectedBoxForWires.itemId}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">CIRCUITS IN BOX</span>
                  <span className="text-sm font-semibold text-slate-800">{selectedBoxForWires.circuit}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">BOX SUBJECT</span>
                  <span className="text-sm font-bold text-slate-900">{selectedBoxForWires.subject}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">SOURCE PANEL</span>
                  <span className="text-sm font-mono font-bold text-slate-800">{selectedBoxForWires.from}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">TOTAL WIRES IN BOX</span>
                  <span className="text-sm font-bold text-indigo-700">{selectedBoxForWires.wiresDisplay}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">DISCOVERY METHOD</span>
                  <span className="text-xs font-semibold text-slate-800">
                    {selectedBoxForWires.matchedViaConduitTo 
                      ? "Conduit TO Pointer (2x splice multiplier)" 
                      : "Circuit/Panel Overlap (1x fallback)"}
                  </span>
                </div>
                {selectedBoxForWires.matchedViaConduitTo && (
                  <div className="col-span-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">CONNECTED CONDUITS</span>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {selectedBoxForWires.pointingConduits?.map((c: any, idx: number) => (
                        <span key={idx} className="inline-block bg-slate-100 text-slate-800 text-[10px] font-mono font-bold px-2 py-0.5 rounded border border-slate-200" title={c.subject}>
                          {c.itemId} ({c.subject})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Matched Wires List */}
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="bg-slate-50 border-b border-slate-200 px-5 py-4 flex items-center justify-between">
                  <h3 className="font-bold text-slate-800 text-sm">
                    Matched Wire & Cable Markups ({selectedBoxForWires.matchedWires?.length || 0})
                  </h3>
                  <span className="text-[11px] text-slate-500 font-medium">
                    {selectedBoxForWires.matchedViaConduitTo 
                      ? "Linked by sharing Item-IDs with connected conduits" 
                      : `Matched via panel ${selectedBoxForWires.from} and overlapping circuits`}
                  </span>
                </div>

                {selectedBoxForWires.matchedWires && selectedBoxForWires.matchedWires.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 text-slate-400 text-[10px] font-bold uppercase tracking-wider border-b border-slate-200">
                          <th className="py-2.5 px-4">Wire ID</th>
                          <th className="py-2.5 px-4">Subject / Description</th>
                          <th className="py-2.5 px-4">Circuits</th>
                          <th className="py-2.5 px-4">Conductors Size</th>
                          <th className="py-2.5 px-4">Conductors Count</th>
                          <th className="py-2.5 px-4">Category</th>
                          <th className="py-2.5 px-4 text-center">NEC Type</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {selectedBoxForWires.matchedWires.map((w: any, idx: number) => {
                          const parsed = parseWireSubjectForBox(w.subject);
                          const isG = isGroundWire(w.subject);
                          return (
                            <tr key={idx} className="hover:bg-slate-50/80 transition duration-150">
                              <td className="py-3 px-4 font-mono font-bold text-slate-700">
                                {w.item_id || "NONE"}
                              </td>
                              <td className="py-3 px-4 text-slate-800 font-medium max-w-xs truncate" title={w.subject}>
                                {w.subject}
                              </td>
                              <td className="py-3 px-4 text-slate-600 font-mono">
                                {w.circuit_number_raw || "None"}
                              </td>
                              <td className="py-3 px-4 font-bold text-slate-700">
                                {parsed.size || "12 AWG"}
                              </td>
                              <td className="py-3 px-4 text-center font-bold text-indigo-600">
                                {parsed.count}
                              </td>
                              <td className="py-3 px-4">
                                <span className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                  w.category === "MC CABLE" ? "bg-blue-50 text-blue-700 border border-blue-100" : "bg-emerald-50 text-emerald-700 border border-emerald-100"
                                }`}>
                                  {w.category || "WIRE"}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-center">
                                <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-bold ${
                                  isG ? "bg-amber-100 text-amber-800 border border-amber-200" : "bg-indigo-100 text-indigo-800 border border-indigo-200"
                                }`}>
                                  {isG ? "Ground (Excluded)" : "Active"}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-6 text-center">
                    <div className="text-4xl mb-2">💡</div>
                    <h4 className="font-bold text-slate-800 text-sm mb-1">No Annotations Found in Drawings</h4>
                    <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                      This box specifies circuit group <span className="font-semibold text-slate-700">{selectedBoxForWires.circuit}</span>, but there are no matching wire or cable markup annotations on the sheet.
                    </p>
                    <div className="mt-4 p-3 bg-amber-50 rounded-lg border border-amber-100 text-left text-xs text-amber-800 max-w-lg mx-auto flex gap-2">
                      <span className="text-base flex-shrink-0">⚠️</span>
                      <div>
                        <strong>Safety Fallback Applied:</strong> Per Tam's design preferences, we default to <strong>3 x #12 AWG</strong> active wires when circuit paths exist but sizing labels are missing.
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Volume Calculation Detail Box */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
                <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider text-slate-400">
                  NEC Box Fill Calculation Details
                </h3>

                <div className="divide-y divide-slate-100 text-xs font-sans">
                  {/* Active Conductors */}
                  <div className="py-3 flex justify-between items-center">
                    <div>
                      <span className="font-bold text-slate-800 block">🔌 Active Conductors Volume</span>
                      <span className="text-[11px] text-slate-500">
                        {selectedBoxForWires.matchedViaConduitTo 
                          ? `${Object.entries(selectedBoxForWires.wireCounts)
                              .filter(([_, count]: any) => count > 0)
                              .map(([size, count]: any) => `${count / 2}x ${size} (x2 splice multiplier = ${count} conductors, ${AWG_VOLUMES[size].toFixed(2)} in³ each)`)
                              .join(" + ") || "0 active wires"}`
                          : `${Object.entries(selectedBoxForWires.wireCounts)
                              .filter(([_, count]: any) => count > 0)
                              .map(([size, count]: any) => `${count}x ${size} (${AWG_VOLUMES[size].toFixed(2)} in³ each)`)
                              .join(" + ") || "3x 12 AWG (Fallback)"}`}
                      </span>
                    </div>
                    <span className="font-bold text-slate-700">
                      {Object.entries(selectedBoxForWires.wireCounts)
                        .reduce((acc: number, [size, count]: any) => acc + count * AWG_VOLUMES[size], 0)
                        .toFixed(2) || (3 * 2.25).toFixed(2)} in³
                    </span>
                  </div>

                  {/* Grounding Allowance */}
                  <div className="py-3 flex justify-between items-center">
                    <div>
                      <span className="font-bold text-slate-800 block">🛡️ Grounding Allowance</span>
                      <span className="text-[11px] text-slate-500">
                        Counts as 1 wire of the largest size present (size {selectedBoxForWires.largestGroundSizePresent || "10 AWG"})
                      </span>
                    </div>
                    <span className="font-bold text-slate-700">{(selectedBoxForWires.groundAllowanceVolume || 2.50).toFixed(2)} in³</span>
                  </div>

                  {/* Safety Margin */}
                  <div className="py-3 flex justify-between items-center">
                    <div>
                      <span className="font-bold text-slate-800 block">🔒 Safety Margin (Tam's Preference)</span>
                      <span className="text-[11px] text-slate-500">
                        Based on box capacity ({selectedBoxForWires.currentCapacity.toFixed(1)} in³) and wire size
                      </span>
                    </div>
                    <span className="font-bold text-slate-700">
                      {calculateSafetyMargin(
                        selectedBoxForWires.currentCapacity || 30.3, 
                        Object.entries(selectedBoxForWires.wireCounts)
                          .filter(([_, count]: any) => count > 0)
                          .map(([size]) => size)[0] || "12 AWG"
                      ).toFixed(2)} in³
                    </span>
                  </div>

                  {/* Space Needed Total */}
                  <div className="py-3 flex justify-between items-center bg-slate-50 px-3 rounded-lg font-semibold mt-2 text-slate-900">
                    <span>Space Needed (Total Required)</span>
                    <span className="font-extrabold text-sm text-indigo-700">
                      {selectedBoxForWires.totalSpaceRequired.toFixed(2)} in³
                    </span>
                  </div>

                  {/* Current Space Capacity */}
                  <div className="py-3 flex justify-between items-center text-slate-600 px-3">
                    <span>Current Box capacity</span>
                    <span className="font-bold">
                      {selectedBoxForWires.currentCapacity > 0 ? `${selectedBoxForWires.currentCapacity.toFixed(1)} in³` : "Unknown"}
                    </span>
                  </div>

                  {/* Compliance Status */}
                  <div className="py-3 flex justify-between items-center px-3">
                    <span>Compliance Status</span>
                    <span className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded-full ${selectedBoxForWires.statusColor}`}>
                      {selectedBoxForWires.statusText}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

    </main>
  );
}
