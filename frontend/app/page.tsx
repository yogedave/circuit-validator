"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import * as XLSX from "xlsx";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8002";

const CATEGORY_PRIORITY = [
  "CONDUIT",
  "PULL BOXES",
  "MC CABLE",
  "U.G CONDUIT",
  "WIRE",
  "CALL OUT",
  "OTHER",
];

type Summary = {
  total_markups: number;
  total_sources: number;
  total_packages: number;
  status_counts: Record<string, number>;
  package_type_counts: Record<string, number>;
  item_id_consistency_counts?: Record<string, number>;
  subject_metadata_consistency_counts?: Record<string, number>;
  wire_id_sequence_consistency_counts?: Record<string, number>;
  wire_phase_circuit_consistency_counts?: Record<string, number>;
  duplicate_component_consistency_counts?: Record<string, number>;
  connector_specification_consistency_counts?: Record<string, number>;
  terminator_specification_consistency_counts?: Record<string, number>;
  voltage_drop_review_counts?: Record<string, number>;
  role_counts: Record<string, number>;
  category_counts: Record<string, number>;
};

type ItemIdConsistency = {
  status: string;
  from_consistent: boolean;
  to_consistent: boolean;
  raw_from_values: string[];
  real_from_values: string[];
  raw_to_values: string[];
  real_to_values: string[];
  issues: string[];
  affected_markups: Markup[];
};

type SubjectMetadataCheck = {
  field: string;
  subject_value: string;
  xml_value: string;
  normalized_subject_value: string;
  normalized_xml_value: string;
  match: boolean;
};

type SubjectMetadataMarkupResult = {
  markup_index: number;
  role: string;
  category: string;
  subject: string;
  item_from: string;
  item_to: string;
  circuit_number_raw: string;
  checks: SubjectMetadataCheck[];
  issues: string[];
  status: string;
};

type SubjectMetadataConsistency = {
  status: string;
  issues: string[];
  markup_results: SubjectMetadataMarkupResult[];
};

type WireIdAffectedMarkup = {
  markup_index: number;
  role: string;
  category: string;
  subject: string;
  wire_id: number;
  from: string;
  to: string;
  circuit_number_raw: string;
  circuit_groups: string[];
  layer: string;
};

type WireIdFamilyResult = {
  wire_family: string;
  status: string;
  actual_ids: number[];
  expected_ids: number[];
  missing_ids: number[];
  duplicate_ids: number[];
  affected_markups: WireIdAffectedMarkup[];
  issues: string[];
};

type WireIdSequenceConsistency = {
  status: string;
  issues: string[];
  family_results: WireIdFamilyResult[];
};

type WirePhaseCircuitResult = {
  circuit_number: number;
  subject_phase: string;
  expected_phase: string;
  match: boolean;
};

type WirePhaseCheckedMarkup = {
  markup_index: number;
  status: string;
  subject: string;
  subject_phase: string;
  circuit_number_raw: string;
  circuit_numbers: number[];
  circuit_results: WirePhaseCircuitResult[];
  issues: string[];
  from: string;
  to: string;
  layer: string;
  circuit_groups: string[];
};

type DuplicateComponentConsistency = {
  status: string;
  issues: string[];
  conduit_count: number;
  box_count: number;
  mc_cable_count: number;
};

type WirePhaseCircuitConsistency = {
  status: string;
  issues: string[];
  checked_markups: WirePhaseCheckedMarkup[];
};

type ConnectorCheckedMarkup = {
  markup_index: number;
  status: string;
  role: string;
  subject: string;
  connectors: string;
  expected: string;
  issues: string[];
};

type ConnectorSpecificationConsistency = {
  status: string;
  issues: string[];
  checked_markups: ConnectorCheckedMarkup[];
};

type TerminatorCheckedMarkup = {
  markup_index: number;
  status: string;
  role: string;
  subject: string;
  conductors: number;
  terminators: string;
  expected: number;
  issues: string[];
};

type TerminatorSpecificationConsistency = {
  status: string;
  issues: string[];
  checked_markups: TerminatorCheckedMarkup[];
};

type VoltageDropConduit = {
  markup_index: number;
  item_id: string;
  subject: string;
  from: string;
  to: string;
  circuit_number_raw: string;
  circuit_groups: string[];
  rounded_length: string;
  detailed_length_ft: string;
  length_ft: number;
  threshold_ft: number;
  exceeds_threshold: boolean;
  status: string;
};

type VoltageDropReview = {
  status: string;
  threshold_ft: number;
  flagged_count: number;
  total_conduits: number;
  flagged_conduits: VoltageDropConduit[];
  checked_conduits: VoltageDropConduit[];
  issues: string[];
};

type PackageValidation = {
  package_key: string;
  source: string;
  item_id: string;
  package_type: string;
  status: string;
  confidence: string;
  markup_count: number;
  to_values: string[];
  subjects: string[];
  conduit_circuits: string[];
  wire_callout_circuits: string[];
  box_circuits: string[];
  missing_from_related: string[];
  extra_in_related: string[];
  green_present: boolean;
  issues: string[];
  conduit_subjects: string[];
  wire_callout_subjects: string[];
  box_subjects: string[];
  item_id_consistency?: ItemIdConsistency;
  subject_metadata_consistency?: SubjectMetadataConsistency;
  wire_id_sequence_consistency?: WireIdSequenceConsistency;
  wire_phase_circuit_consistency?: WirePhaseCircuitConsistency;
  duplicate_component_consistency?: DuplicateComponentConsistency;
  connector_specification_consistency?: ConnectorSpecificationConsistency;
  terminator_specification_consistency?: TerminatorSpecificationConsistency;
  voltage_drop_review?: VoltageDropReview;
};

type Markup = {
  markup_index: number;
  role: string;
  subject: string;
  category: string;
  from: string;
  to: string;
  circuit_number_raw: string;
  circuit_groups: string[];
  measurement_value: string;
  measurement_unit: string;
  added_length: string;
  layer: string;
  color: string;
};

type PackageDetail = {
  validation: PackageValidation;
  package: {
    package_key: string;
    source: string;
    item_id: string;
    markups: Markup[];
  };
};

type BadItemIdItem = {
  markup_index: number;
  subject: string;
  item_id: string;
  from: string;
  to: string;
  category: string;
  circuit_number_raw: string;
  layer: string;
  measurement_value: string;
  measurement_unit: string;
  color: string;
  sub_category?: string;
};

type PreflightResult = {
  total_markups: number;
  bad_item_id_count: number;
  has_bad_item_ids: boolean;
  bad_item_id_items: BadItemIdItem[];
};

type UploadResponse = {
  project_id?: string;
  summary?: Summary;
  requires_confirmation?: boolean;
  message?: string;
  preflight?: PreflightResult;
};

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    verified_xml: "bg-green-100 text-green-800",
    needs_review: "bg-red-100 text-red-800",
    partially_verified_xml: "bg-yellow-100 text-yellow-800",
    box_package: "bg-blue-100 text-blue-800",
    verified_pull_box: "bg-green-100 text-green-800",
    needs_review_pull_box: "bg-red-100 text-red-800",
    unlinked_pull_box_needs_review: "bg-red-100 text-red-800",
    wire_callout_package: "bg-blue-100 text-blue-800",
    mc_cable_package: "bg-blue-100 text-blue-800",
  };

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold ${
        styles[status] || "bg-gray-100 text-gray-700"
      }`}
    >
      {status}
    </span>
  );
}

function ListText({ items }: { items?: string[] }) {
  if (!items || items.length === 0) {
    return <span className="text-gray-400">—</span>;
  }

  return (
    <div className="space-y-1">
      {items.map((item, index) => (
        <div key={`${item}-${index}`}>{item}</div>
      ))}
    </div>
  );
}

function getMainCategory(row: PackageValidation) {
  const allText = [
    ...(row.subjects || []),
    ...(row.conduit_subjects || []),
    ...(row.wire_callout_subjects || []),
    ...(row.box_subjects || []),
    row.package_type || "",
  ]
    .join(" ")
    .toUpperCase();

  if (allText.includes("U.G") || allText.includes("PVC")) {
    return "U.G CONDUIT";
  }

  if (allText.includes("PULL BOX")) {
    return "PULL BOXES";
  }

  if (allText.includes("MC CABLE")) {
    return "MC CABLE";
  }

  if (
    allText.includes("CONDUIT") ||
    allText.includes("EMT") ||
    allText.includes("O.H") ||
    allText.includes("STUB")
  ) {
    return "CONDUIT";
  }

  if (allText.includes("COILPAK") || row.package_type === "wire_callout_package") {
    return "WIRE";
  }

  if (allText.includes("CALL OUT")) {
    return "CALL OUT";
  }

  return "OTHER";
}

function getClassName(row: PackageValidation) {
  const category = getMainCategory(row);

  if (category === "CONDUIT") return "Conduit Package";
  if (category === "U.G CONDUIT") return "Underground Conduit Package";
  if (category === "PULL BOXES") return "Pull Box / Junction Box";
  if (category === "MC CABLE") return "MC Cable";
  if (category === "WIRE") return "Wire / CoilPAK";
  if (category === "CALL OUT") return "Callout";

  return "Other Markup";
}

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [savedFileName, setSavedFileName] = useState<string>("");
  const [projectId, setProjectId] = useState<string>("");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [allPackages, setAllPackages] = useState<PackageValidation[]>([]);
  const [selectedPackage, setSelectedPackage] = useState<PackageDetail | null>(
    null
  );
  const [detailLoading, setDetailLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [preflightWarning, setPreflightWarning] = useState<PreflightResult | null>(null);
  const [cleanCategoryOpen, setCleanCategoryOpen] = useState(false);

  // Restore state from sessionStorage on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      // A fresh page load or manual browser reload will reset the window object.
      // If window.__spa_initialized is not set, it means this is a reload or initial entry.
      if (!(window as any).__spa_initialized) {
        (window as any).__spa_initialized = true;
        sessionStorage.removeItem("saved_project_id");
        sessionStorage.removeItem("saved_summary");
        sessionStorage.removeItem("saved_all_packages");
        sessionStorage.removeItem("saved_file_name");
        sessionStorage.removeItem("saved_preflight_warning");
        return;
      }

      try {
        const savedId = sessionStorage.getItem("saved_project_id");
        const savedSum = sessionStorage.getItem("saved_summary");
        const savedPkgs = sessionStorage.getItem("saved_all_packages");
        const savedName = sessionStorage.getItem("saved_file_name");
        const savedPreflight = sessionStorage.getItem("saved_preflight_warning");

        if (savedId) setProjectId(savedId);
        if (savedSum) setSummary(JSON.parse(savedSum));
        if (savedPkgs) setAllPackages(JSON.parse(savedPkgs));
        if (savedName) setSavedFileName(savedName);
        if (savedPreflight) setPreflightWarning(JSON.parse(savedPreflight));
      } catch (err) {
        console.error("Failed to restore validation state:", err);
      }
    }
  }, []);

  const needsReview = useMemo(
    () => allPackages.filter((p) => p.status === "needs_review"),
    [allPackages]
  );

  const partial = useMemo(
    () => allPackages.filter((p) => p.status === "partially_verified_xml"),
    [allPackages]
  );

  const itemIdConsistencyIssues = useMemo(
    () =>
      allPackages.filter(
        (p) => p.item_id_consistency?.status === "needs_review"
      ),
    [allPackages]
  );

  const subjectMetadataIssues = useMemo(
    () =>
      allPackages.filter(
        (p) => p.subject_metadata_consistency?.status === "needs_review"
      ),
    [allPackages]
  );

  const wireIdSequenceIssues = useMemo(
    () =>
      allPackages.filter(
        (p) => p.wire_id_sequence_consistency?.status === "needs_review"
      ),
    [allPackages]
  );

  const wirePhaseCircuitIssues = useMemo(
    () =>
      allPackages.filter(
        (p) => p.wire_phase_circuit_consistency?.status === "needs_review"
      ),
    [allPackages]
  );

  const duplicateComponentIssues = useMemo(
    () =>
      allPackages.filter(
        (p) => p.duplicate_component_consistency?.status === "needs_review"
      ),
    [allPackages]
  );

  const connectorSpecificationIssues = useMemo(
    () =>
      allPackages.filter(
        (p) => p.connector_specification_consistency?.status === "needs_review"
      ),
    [allPackages]
  );

  const terminatorSpecificationIssues = useMemo(
    () =>
      allPackages.filter(
        (p) => p.terminator_specification_consistency?.status === "needs_review"
      ),
    [allPackages]
  );

  const voltageDropIssues = useMemo(
    () =>
      allPackages.filter(
        (p) => p.voltage_drop_review?.status === "needs_voltage_drop_review"
      ),
    [allPackages]
  );

  const cleanPackages = useMemo(
    () =>
      allPackages.filter(
        (p) =>
          p.status !== "needs_review" &&
          p.status !== "partially_verified_xml" &&
          p.item_id_consistency?.status !== "needs_review" &&
          p.subject_metadata_consistency?.status !== "needs_review" &&
          p.wire_id_sequence_consistency?.status !== "needs_review" &&
          p.wire_phase_circuit_consistency?.status !== "needs_review" &&
          p.duplicate_component_consistency?.status !== "needs_review" &&
          p.connector_specification_consistency?.status !== "needs_review" &&
          p.terminator_specification_consistency?.status !== "needs_review" &&
          p.voltage_drop_review?.status !== "needs_voltage_drop_review"
      ),
    [allPackages]
  );

  async function fetchAllPackages(id: string): Promise<PackageValidation[]> {
    const response = await fetch(`${API_BASE_URL}/api/projects/${id}/packages`);

    if (!response.ok) {
      throw new Error("Failed to fetch packages");
    }

    const data = await response.json();
    return data.packages || [];
  }

  async function openPackageDetail(packageKey: string) {
    if (!projectId) return;

    setDetailLoading(true);
    setSelectedPackage(null);

    try {
      const encodedKey = encodeURIComponent(packageKey);
      const response = await fetch(
        `${API_BASE_URL}/api/projects/${projectId}/packages/${encodedKey}`
      );

      if (!response.ok) {
        throw new Error("Failed to fetch package detail");
      }

      const data: PackageDetail = await response.json();
      setSelectedPackage(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to open detail");
    } finally {
      setDetailLoading(false);
    }
  }

  function exportMainPageToExcel() {
    if (!summary || allPackages.length === 0) {
      setError("No report data available to export.");
      return;
    }

    const needsReviewRows = allPackages.filter(
      (p) => p.status === "needs_review"
    );

    const partiallyVerifiedRows = allPackages.filter(
      (p) => p.status === "partially_verified_xml"
    );

    const cleanRows = allPackages.filter(
      (p) =>
        p.status !== "needs_review" &&
        p.status !== "partially_verified_xml"
    );

    const packageToRow = (p: PackageValidation) => ({
      "Package Key": p.package_key,
      Source: p.source,
      "Item ID": p.item_id,
      "Main Category": getMainCategory(p),
      "Class Name": getClassName(p),
      "Package Type": p.package_type,
      Status: p.status,
      Confidence: p.confidence,
      "Markup Count": p.markup_count,
      "Green Present": p.green_present ? "Yes" : "No",
      "TO Values": (p.to_values || []).join(" | "),
      "Conduit Subjects": (p.conduit_subjects || []).join(" | "),
      "Wire/Callout Subjects": (p.wire_callout_subjects || []).join(" | "),
      "Box Subjects": (p.box_subjects || []).join(" | "),
      "Conduit Circuits": (p.conduit_circuits || []).join(" | "),
      "Wire/Callout Circuits": (p.wire_callout_circuits || []).join(" | "),
      "Box Circuits": (p.box_circuits || []).join(" | "),
      Missing: (p.missing_from_related || []).join(" | "),
      Extra: (p.extra_in_related || []).join(" | "),
      Issues: (p.issues || []).join(" | "),
      "ITEM-ID Consistency Status": p.item_id_consistency?.status || "",
      "ITEM-ID FROM Consistent": p.item_id_consistency?.from_consistent ? "Yes" : "No",
      "ITEM-ID TO Consistent": p.item_id_consistency?.to_consistent ? "Yes" : "No",
      "ITEM-ID FROM Values": (p.item_id_consistency?.real_from_values || []).join(" | "),
      "ITEM-ID Real TO Values": (p.item_id_consistency?.real_to_values || []).join(" | "),
      "ITEM-ID Consistency Issues": (p.item_id_consistency?.issues || []).join(" | "),
      "Subject Metadata Status": p.subject_metadata_consistency?.status || "",
      "Subject Metadata Issues": (p.subject_metadata_consistency?.issues || []).join(" | "),
      "Wire ID Sequence Status": p.wire_id_sequence_consistency?.status || "",
      "Wire ID Sequence Issues": (p.wire_id_sequence_consistency?.issues || []).join(" | "),
      "Wire Phase Circuit Status": p.wire_phase_circuit_consistency?.status || "",
      "Wire Phase Circuit Issues": (p.wire_phase_circuit_consistency?.issues || []).join(" | "),
    });

    const workbook = XLSX.utils.book_new();

    const summaryRows = [
      { Metric: "Project ID", Value: projectId },
      { Metric: "Total Markups", Value: summary.total_markups },
      { Metric: "Total Sources", Value: summary.total_sources },
      { Metric: "Total Packages", Value: summary.total_packages },
      {
        Metric: "Needs Review",
        Value: summary.status_counts.needs_review || 0,
      },
      {
        Metric: "Partially Verified",
        Value: summary.status_counts.partially_verified_xml || 0,
      },
      {
        Metric: "Verified XML",
        Value: summary.status_counts.verified_xml || 0,
      },
    ];

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(summaryRows),
      "Summary"
    );

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(
        Object.entries(summary.status_counts).map(([status, count]) => ({
          Status: status,
          Count: count,
        }))
      ),
      "Status Counts"
    );

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(
        Object.entries(summary.category_counts).map(([category, count]) => ({
          Category: category,
          Count: count,
        }))
      ),
      "Category Counts"
    );

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(needsReviewRows.map(packageToRow)),
      "Needs Review"
    );

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(partiallyVerifiedRows.map(packageToRow)),
      "Partially Verified"
    );

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(cleanRows.map(packageToRow)),
      "Verified Clean Items"
    );

    const fileName = `circuit-validation-report-${projectId || "project"}.xlsx`;
    XLSX.writeFile(workbook, fileName);
  }

  async function handleUpload(force = false) {
    if (!file) {
      setError("Please select an XML file first.");
      return;
    }

    setLoading(true);
    setError("");

    if (!force) {
      setSummary(null);
      setAllPackages([]);
      setProjectId("");
      setSelectedPackage(null);
      setPreflightWarning(null);
      if (typeof window !== "undefined") {
        sessionStorage.removeItem("saved_project_id");
        sessionStorage.removeItem("saved_summary");
        sessionStorage.removeItem("saved_all_packages");
        sessionStorage.removeItem("saved_preflight_warning");
      }
    }

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("force", force ? "true" : "false");

      const response = await fetch(`${API_BASE_URL}/api/projects/upload`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const err = await response.json().catch(() => null);
        throw new Error(err?.detail || "Upload failed");
      }

      const data: UploadResponse = await response.json();

      // Store the active project ID immediately so the calculator is updated,
      // even if there is a preflight ITEM-ID quality warning.
      if (data.project_id && typeof window !== "undefined") {
        localStorage.setItem("active_project_id", data.project_id);
        sessionStorage.setItem("saved_project_id", data.project_id);
      }

      if (data.requires_confirmation && data.preflight) {
        setPreflightWarning(data.preflight);
        setProjectId(data.project_id || "");
        if (typeof window !== "undefined") {
          sessionStorage.setItem("saved_preflight_warning", JSON.stringify(data.preflight));
        }
        return;
      }

      if (!data.project_id || !data.summary) {
        throw new Error("Upload response did not include project result.");
      }

      setPreflightWarning(null);
      setProjectId(data.project_id);
      setSummary(data.summary);

      const packages = await fetchAllPackages(data.project_id);
      setAllPackages(packages);

      if (typeof window !== "undefined") {
        sessionStorage.setItem("saved_summary", JSON.stringify(data.summary));
        sessionStorage.setItem("saved_all_packages", JSON.stringify(packages));
        sessionStorage.removeItem("saved_preflight_warning");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    setFile(null);
    setSavedFileName("");
    setProjectId("");
    setSummary(null);
    setAllPackages([]);
    setSelectedPackage(null);
    setError("");
    setPreflightWarning(null);
    setCleanCategoryOpen(false);

    if (typeof window !== "undefined") {
      sessionStorage.removeItem("saved_project_id");
      sessionStorage.removeItem("saved_summary");
      sessionStorage.removeItem("saved_all_packages");
      sessionStorage.removeItem("saved_file_name");
      sessionStorage.removeItem("saved_preflight_warning");
      localStorage.removeItem("active_project_id");
    }

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    if (fileInput) {
      fileInput.value = "";
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Circuit XML Validator</h1>
            <p className="mt-2 text-sm text-slate-600">
              Upload a markup XML file and validate circuit/package consistency
              using strict exact circuit-group matching.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/calculator"
              className="inline-flex items-center gap-2 rounded-lg bg-[#8C6D58] hover:bg-[#7D5F4A] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition duration-200"
            >
              Conduit Calculator →
            </Link>
            <Link
              href="/box-fill"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition duration-200"
            >
              Box Fill Calculator →
            </Link>
          </div>
        </header>

        <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold">Upload XML</h2>

          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <div className="flex flex-col gap-1 w-full md:w-auto">
              <input
                type="file"
                accept=".xml"
                onChange={(event) => {
                  const selected = event.target.files?.[0] || null;
                  setFile(selected);
                  if (selected) {
                    setSavedFileName(selected.name);
                    if (typeof window !== "undefined") {
                      sessionStorage.setItem("saved_file_name", selected.name);
                    }
                  }
                }}
                className="block w-full rounded-lg border border-slate-300 bg-white p-2 text-sm"
              />
              {savedFileName && !file && (
                <span className="text-xs text-slate-500 italic">
                  Previously loaded: <strong className="text-slate-700">{savedFileName}</strong>
                </span>
              )}
            </div>

            <button
              onClick={() => handleUpload(false)}
              disabled={loading}
              className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Processing..." : "Upload & Validate"}
            </button>

            <button
              onClick={handleReset}
              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-5 py-2 text-sm font-semibold text-slate-700 transition duration-150 shadow-sm"
            >
              Reset
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {projectId && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
              Project ID: <span className="font-mono">{projectId}</span>
            </div>
          )}
        </section>

        {preflightWarning && (
          <ItemIdPreflightWarning
            preflight={preflightWarning}
            loading={loading}
            onCancel={() => {
              setPreflightWarning(null);
              if (typeof window !== "undefined") {
                sessionStorage.removeItem("saved_preflight_warning");
              }
            }}
            onContinue={() => handleUpload(true)}
          />
        )}



        {summary && (
          <>
            <section className="mb-6 flex justify-end">
              <button
                onClick={exportMainPageToExcel}
                className="rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Download Main Page Excel
              </button>
            </section>

            <section className="mb-6 grid gap-4 md:grid-cols-4">
              <SummaryCard label="Total Markups" value={summary.total_markups} />
              <SummaryCard label="Sources" value={summary.total_sources} />
              <SummaryCard label="Packages" value={summary.total_packages} />
              <SummaryCard
                label="Needs Review"
                value={summary.status_counts.needs_review || 0}
                danger
              />
            </section>

            <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-lg font-semibold">Status Summary</h2>
              <div className="flex flex-wrap gap-3">
                {Object.entries(summary.status_counts).map(([status, count]) => (
                  <div
                    key={status}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
                  >
                    <StatusBadge status={status} />
                    <div className="mt-2 text-2xl font-bold">{count}</div>
                  </div>
                ))}
              </div>
            </section>

            {(selectedPackage || detailLoading) && (
              <DetailDrawer
                detail={selectedPackage}
                loading={detailLoading}
                onClose={() => setSelectedPackage(null)}
              />
            )}

            <ItemIdConsistencyTable
              rows={itemIdConsistencyIssues}
              onOpen={openPackageDetail}
            />

            <SubjectMetadataConsistencyTable
              rows={subjectMetadataIssues}
              onOpen={openPackageDetail}
            />

            <WireIdSequenceTable
              rows={wireIdSequenceIssues}
              onOpen={openPackageDetail}
            />

            <WirePhaseCircuitTable
              rows={wirePhaseCircuitIssues}
              onOpen={openPackageDetail}
            />

            <DuplicateComponentReviewTable
              rows={duplicateComponentIssues}
              onOpen={openPackageDetail}
            />

            <ConnectorSpecificationReviewTable
              rows={connectorSpecificationIssues}
              onOpen={openPackageDetail}
            />

            <TerminatorSpecificationReviewTable
              rows={terminatorSpecificationIssues}
              onOpen={openPackageDetail}
            />

            <VoltageDropReviewTable
              rows={voltageDropIssues}
              onOpen={openPackageDetail}
            />

            <PackageTable
              title="Needs Review"
              description="These packages have strict circuit-group mismatches or missing related data. Review these first."
              rows={needsReview}
              onOpen={openPackageDetail}
            />

            <PackageTable
              title="Partially Verified"
              description="These packages have usable XML relationships but still contain warnings."
              rows={partial}
              onOpen={openPackageDetail}
            />

            <section className="mb-6 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <button
                onClick={() => setCleanCategoryOpen(!cleanCategoryOpen)}
                className="w-full flex items-center justify-between p-5 text-left hover:bg-slate-50 transition-colors focus:outline-none"
              >
                <div>
                  <h2 className="text-lg font-semibold flex items-center gap-2">
                    Verified / Clean Items by Category
                    <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800">
                      {cleanPackages.length} {cleanPackages.length === 1 ? "package" : "packages"}
                    </span>
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Needs Review and Partially Verified items are not repeated here.
                  </p>
                </div>
                <span className="text-slate-400 text-lg">
                  {cleanCategoryOpen ? "▲" : "▼"}
                </span>
              </button>

              {cleanCategoryOpen && (
                <div className="border-t border-slate-200 p-5 bg-slate-50/30">
                  {cleanPackages.length === 0 ? (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                      No clean packages found.
                    </div>
                  ) : (
                    CATEGORY_PRIORITY.map((category) => {
                      const rows = cleanPackages.filter(
                        (p) => getMainCategory(p) === category
                      );

                      if (rows.length === 0) return null;

                      return (
                        <div key={category} className="mb-8 last:mb-0">
                          <h3 className="mb-3 text-base font-bold">
                            {category} ({rows.length})
                          </h3>

                          <PackageTable
                            title=""
                            description=""
                            rows={rows}
                            onOpen={openPackageDetail}
                            compact
                          />
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

function ItemIdPreflightWarning({
  preflight,
  onContinue,
  onCancel,
  loading,
}: {
  preflight: PreflightResult;
  onContinue: () => void;
  onCancel: () => void;
  loading: boolean;
}) {
  const [activeFilter, setActiveFilter] = useState<string>("All");

  // Calculate counts for each filter
  const counts = useMemo(() => {
    const items = preflight.bad_item_id_items || [];
    return {
      All: items.length,
      Conduit: items.filter((x) => x.sub_category === "Conduit").length,
      Wire: items.filter((x) => x.sub_category === "Wire").length,
      "MC Cable": items.filter((x) => x.sub_category === "MC Cable").length,
      "Pull Box": items.filter((x) => x.sub_category === "Pull Box").length,
    };
  }, [preflight.bad_item_id_items]);

  // Filter items based on activeFilter selection
  const filteredItems = useMemo(() => {
    const items = preflight.bad_item_id_items || [];
    if (activeFilter === "All") return items;
    return items.filter((x) => x.sub_category === activeFilter);
  }, [preflight.bad_item_id_items, activeFilter]);

  const filterTabs = [
    { name: "All", count: counts.All },
    { name: "Conduit", count: counts.Conduit },
    { name: "Wire", count: counts.Wire },
    { name: "MC Cable", count: counts["MC Cable"] },
    { name: "Pull Box", count: counts["Pull Box"] },
  ];

  return (
    <section className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-5 shadow-sm">
      <div className="mb-4 flex flex-col justify-between gap-3 md:flex-row md:items-start">
        <div>
          <h2 className="text-lg font-bold text-amber-900">
            ITEM-ID quality warning
          </h2>
          <p className="mt-1 text-sm text-amber-800">
            {preflight.bad_item_id_count} key markups have empty or NONE item IDs.
            These items may not group correctly into packages.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={onCancel}
            className="rounded-lg border border-amber-300 bg-white px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100"
          >
            Cancel
          </button>

          <button
            onClick={onContinue}
            disabled={loading}
            className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
          >
            {loading ? "Processing..." : "Continue Anyway"}
          </button>
        </div>
      </div>

      {/* Filter Tabs/Pills */}
      <div className="mb-4 flex flex-wrap gap-2">
        {filterTabs.map((tab) => (
          <button
            key={tab.name}
            onClick={() => setActiveFilter(tab.name)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold border transition ${
              activeFilter === tab.name
                ? "bg-amber-800 text-white border-amber-800 shadow-sm"
                : "bg-white text-amber-950 border-amber-300 hover:bg-amber-100"
            }`}
          >
            {tab.name}
            <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
              activeFilter === tab.name
                ? "bg-amber-700 text-white"
                : "bg-amber-100 text-amber-900"
            }`}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {filteredItems.length === 0 ? (
        <div className="text-center py-8 text-amber-800 text-xs border border-dashed border-amber-200 rounded-lg bg-white">
          No items found in this category.
        </div>
      ) : (
        <div className="max-h-96 overflow-auto rounded-lg border border-amber-200 bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b bg-amber-100 uppercase tracking-wide text-amber-900">
                <th className="p-2">Index</th>
                <th className="p-2">Category</th>
                <th className="p-2">Subject</th>
                <th className="p-2">FROM</th>
                <th className="p-2">TO</th>
                <th className="p-2">Raw Circuit</th>
                <th className="p-2">Layer</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => (
                <tr key={`${item.markup_index}-${item.subject}`} className="border-b align-top">
                  <td className="p-2 font-semibold">{item.markup_index}</td>
                  <td className="p-2 font-medium text-amber-900">{item.sub_category}</td>
                  <td className="p-2">{item.subject || "—"}</td>
                  <td className="p-2">{item.from || "—"}</td>
                  <td className="p-2">{item.to || "—"}</td>
                  <td className="p-2 font-mono">{item.circuit_number_raw || "—"}</td>
                  <td className="p-2">{item.layer || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}



function SummaryCard({
  label,
  value,
  danger = false,
}: {
  label: string;
  value: number;
  danger?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-5 shadow-sm ${
        danger
          ? "border-red-200 bg-red-50"
          : "border-slate-200 bg-white"
      }`}
    >
      <div className={danger ? "text-sm text-red-600" : "text-sm text-slate-500"}>
        {label}
      </div>
      <div className={danger ? "mt-2 text-3xl font-bold text-red-700" : "mt-2 text-3xl font-bold"}>
        {value}
      </div>
    </div>
  );
}

function ItemIdConsistencyTable({
  rows,
  onOpen,
}: {
  rows: PackageValidation[];
  onOpen: (packageKey: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section className="mb-6 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-5 text-left hover:bg-slate-50 transition-colors focus:outline-none"
      >
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            ITEM-ID Consistency Review
            {rows.length > 0 ? (
              <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                {rows.length} {rows.length === 1 ? "issue" : "issues"}
              </span>
            ) : (
              <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800">
                Clean
              </span>
            )}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            These packages reuse the same ITEM-ID but have inconsistent FROM or real TO values.
          </p>
        </div>
        <span className="text-slate-400 text-lg">
          {isOpen ? "▲" : "▼"}
        </span>
      </button>

      {isOpen && (
        <div className="border-t border-slate-200 p-5 bg-slate-50/30">
          {rows.length === 0 ? (
            <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
              No ITEM-ID consistency issues found.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <th className="p-3">Package</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">FROM Values</th>
                    <th className="p-3">Real TO Values</th>
                    <th className="p-3">Issues</th>
                    <th className="p-3">Affected Markups</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const consistency = row.item_id_consistency;

                    return (
                      <tr key={row.package_key} className="border-b align-top">
                        <td className="p-3">
                          <button
                            onClick={() => onOpen(row.package_key)}
                            className="text-left font-semibold text-blue-700 hover:underline"
                          >
                            {row.package_key}
                          </button>
                          <div className="text-xs text-slate-500">
                            Source: {row.source} | Item: {row.item_id}
                          </div>
                        </td>
                        <td className="p-3">
                          <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-800">
                            needs_review
                          </span>
                        </td>
                        <td className="p-3">
                          <ListText items={consistency?.real_from_values || []} />
                        </td>
                        <td className="p-3">
                          <ListText items={consistency?.real_to_values || []} />
                        </td>
                        <td className="p-3 text-red-700">
                          <ListText items={consistency?.issues || []} />
                        </td>
                        <td className="p-3">
                          {consistency?.affected_markups?.length || 0}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function SubjectMetadataConsistencyTable({
  rows,
  onOpen,
}: {
  rows: PackageValidation[];
  onOpen: (packageKey: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section className="mb-6 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-5 text-left hover:bg-slate-50 transition-colors focus:outline-none"
      >
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            Subject Metadata Consistency Review
            {rows.length > 0 ? (
              <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                {rows.length} {rows.length === 1 ? "issue" : "issues"}
              </span>
            ) : (
              <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800">
                Clean
              </span>
            )}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Checks whether the visible Subject text matches structured XML fields like CONDUIT_TYPE, CONDUIT_SIZE, and CONDUCTOR_SIZES.
          </p>
        </div>
        <span className="text-slate-400 text-lg">
          {isOpen ? "▲" : "▼"}
        </span>
      </button>

      {isOpen && (
        <div className="border-t border-slate-200 p-5 bg-slate-50/30">
          {rows.length === 0 ? (
            <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
              No Subject Metadata consistency issues found.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <th className="p-3">Package</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Issue Count</th>
                    <th className="p-3">Issues</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const consistency = row.subject_metadata_consistency;

                    return (
                      <tr key={row.package_key} className="border-b align-top">
                        <td className="p-3">
                          <button
                            onClick={() => onOpen(row.package_key)}
                            className="text-left font-semibold text-blue-700 hover:underline"
                          >
                            {row.package_key}
                          </button>
                          <div className="text-xs text-slate-500">
                            Source: {row.source} | Item: {row.item_id}
                          </div>
                        </td>
                        <td className="p-3">
                          <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-800">
                            needs_review
                          </span>
                        </td>
                        <td className="p-3">
                          {consistency?.issues?.length || 0}
                        </td>
                        <td className="p-3 text-red-700">
                          <ListText items={consistency?.issues || []} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function WireIdSequenceTable({
  rows,
  onOpen,
}: {
  rows: PackageValidation[];
  onOpen: (packageKey: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  const totalIssuesCount = rows.reduce((acc, row) => {
    const families = row.wire_id_sequence_consistency?.family_results?.filter(
      (f) => f.status === "needs_review"
    ) || [];
    return acc + families.length;
  }, 0);

  return (
    <section className="mb-6 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-5 text-left hover:bg-slate-50 transition-colors focus:outline-none"
      >
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            Wire ID Sequence Review
            {totalIssuesCount > 0 ? (
              <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                {totalIssuesCount} {totalIssuesCount === 1 ? "issue" : "issues"}
              </span>
            ) : (
              <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800">
                Clean
              </span>
            )}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Checks WIRE subjects containing ID# numbers. Sequence must start at ID#0 and be continuous without missing or duplicates.
          </p>
        </div>
        <span className="text-slate-400 text-lg">
          {isOpen ? "▲" : "▼"}
        </span>
      </button>

      {isOpen && (
        <div className="border-t border-slate-200 p-5 bg-slate-50/30">
          {rows.length === 0 ? (
            <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
              No Wire ID sequence issues found.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <th className="p-3">Package</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Wire Family</th>
                    <th className="p-3">Actual IDs</th>
                    <th className="p-3">Expected IDs</th>
                    <th className="p-3">Issues</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.flatMap((row) => {
                    const families =
                      row.wire_id_sequence_consistency?.family_results?.filter(
                        (family) => family.status === "needs_review"
                      ) || [];

                    return families.map((family) => (
                      <tr
                        key={`${row.package_key}-${family.wire_family}`}
                        className="border-b align-top"
                      >
                        <td className="p-3">
                          <button
                            onClick={() => onOpen(row.package_key)}
                            className="text-left font-semibold text-blue-700 hover:underline"
                          >
                            {row.package_key}
                          </button>
                          <div className="text-xs text-slate-500">
                            Source: {row.source} | Item: {row.item_id}
                          </div>
                        </td>
                        <td className="p-3">
                          <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-800">
                            needs_review
                          </span>
                        </td>
                        <td className="p-3">{family.wire_family}</td>
                        <td className="p-3">
                          {family.actual_ids.map((id) => `ID#${id}`).join(", ")}
                        </td>
                        <td className="p-3">
                          {family.expected_ids.map((id) => `ID#${id}`).join(", ")}
                        </td>
                        <td className="p-3 text-red-700">
                          <ListText items={family.issues || []} />
                        </td>
                      </tr>
                    ));
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function WirePhaseCircuitTable({
  rows,
  onOpen,
}: {
  rows: PackageValidation[];
  onOpen: (packageKey: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  const totalIssuesCount = rows.reduce((acc, row) => {
    const failedMarkups =
      row.wire_phase_circuit_consistency?.checked_markups?.filter(
        (m) => m.status === "needs_review"
      ) || [];
    const badCircuits = failedMarkups.flatMap((m) =>
      m.circuit_results.filter((res) => !res.match)
    );
    return acc + badCircuits.length;
  }, 0);

  return (
    <section className="mb-6 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-5 text-left hover:bg-slate-50 transition-colors focus:outline-none"
      >
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            Wire Phase Circuit Review
            {totalIssuesCount > 0 ? (
              <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                {totalIssuesCount} {totalIssuesCount === 1 ? "issue" : "issues"}
              </span>
            ) : (
              <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800">
                Clean
              </span>
            )}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Checks WIRE subjects containing A+N, B+N, or C+N. Circuit numbers must follow the repeating pattern: 1,2=A+N; 3,4=B+N; 5,6=C+N.
          </p>
        </div>
        <span className="text-slate-400 text-lg">
          {isOpen ? "▲" : "▼"}
        </span>
      </button>

      {isOpen && (
        <div className="border-t border-slate-200 p-5 bg-slate-50/30">
          {rows.length === 0 ? (
            <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
              No Wire Phase Circuit issues found.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <th className="p-3">Package</th>
                    <th className="p-3">Subject</th>
                    <th className="p-3">Subject Phase</th>
                    <th className="p-3">Circuit</th>
                    <th className="p-3">Expected Phase</th>
                    <th className="p-3">Issues</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.flatMap((row) => {
                    const failedMarkups =
                      row.wire_phase_circuit_consistency?.checked_markups?.filter(
                        (m) => m.status === "needs_review"
                      ) || [];

                    return failedMarkups.flatMap((markup) =>
                      markup.circuit_results
                        .filter((result) => !result.match)
                        .map((result) => (
                          <tr
                            key={`${row.package_key}-${markup.markup_index}-${result.circuit_number}`}
                            className="border-b align-top"
                          >
                            <td className="p-3">
                              <button
                                onClick={() => onOpen(row.package_key)}
                                className="text-left font-semibold text-blue-700 hover:underline"
                              >
                                {row.package_key}
                              </button>
                              <div className="text-xs text-slate-500">
                                Source: {row.source} | Item: {row.item_id}
                              </div>
                            </td>
                            <td className="p-3">{markup.subject}</td>
                            <td className="p-3 font-semibold">{result.subject_phase}</td>
                            <td className="p-3">{result.circuit_number}</td>
                            <td className="p-3 text-red-700">{result.expected_phase}</td>
                            <td className="p-3 text-red-700">
                              <ListText items={markup.issues || []} />
                            </td>
                          </tr>
                        ))
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function DuplicateComponentReviewTable({
  rows,
  onOpen,
}: {
  rows: PackageValidation[];
  onOpen: (packageKey: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  const totalIssuesCount = rows.length;

  return (
    <section className="mb-6 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-5 text-left hover:bg-slate-50 transition-colors focus:outline-none"
      >
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            Duplicate Component Review
            {totalIssuesCount > 0 ? (
              <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                {totalIssuesCount} {totalIssuesCount === 1 ? "issue" : "issues"}
              </span>
            ) : (
              <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800">
                Clean
              </span>
            )}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Checks if multiple items of the same role (conduits, pull boxes, or MC cables) mistakenly share the same ITEM-ID.
          </p>
        </div>
        <span className="text-slate-400 text-lg">
          {isOpen ? "▲" : "▼"}
        </span>
      </button>

      {isOpen && (
        <div className="border-t border-slate-200 p-5 bg-slate-50/30">
          {rows.length === 0 ? (
            <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
              No duplicate ITEM-ID component issues found.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <th className="p-3">Package</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-center">Conduits</th>
                    <th className="p-3 text-center">Pull Boxes</th>
                    <th className="p-3 text-center">MC Cables</th>
                    <th className="p-3">Issues</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const consistency = row.duplicate_component_consistency;

                    return (
                      <tr key={row.package_key} className="border-b align-top">
                        <td className="p-3">
                          <button
                            onClick={() => onOpen(row.package_key)}
                            className="text-left font-semibold text-blue-700 hover:underline"
                          >
                            {row.package_key}
                          </button>
                          <div className="text-xs text-slate-500">
                            Source: {row.source} | Item: {row.item_id}
                          </div>
                        </td>
                        <td className="p-3">
                          <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-800">
                            needs_review
                          </span>
                        </td>
                        <td className="p-3 text-center font-bold">
                          {consistency?.conduit_count || 0}
                        </td>
                        <td className="p-3 text-center font-bold">
                          {consistency?.box_count || 0}
                        </td>
                        <td className="p-3 text-center font-bold">
                          {consistency?.mc_cable_count || 0}
                        </td>
                        <td className="p-3 text-red-700">
                          <ListText items={consistency?.issues || []} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function ConnectorSpecificationReviewTable({
  rows,
  onOpen,
}: {
  rows: PackageValidation[];
  onOpen: (packageKey: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  const totalIssuesCount = useMemo(() => {
    return rows.reduce((acc, row) => {
      const failedMarkups =
        row.connector_specification_consistency?.checked_markups?.filter(
          (m) => m.status === "needs_review"
        ) || [];
      return acc + failedMarkups.length;
    }, 0);
  }, [rows]);

  return (
    <section className="mb-6 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-5 text-left hover:bg-slate-50 transition-colors focus:outline-none"
      >
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            Connector Specification Review
            {totalIssuesCount > 0 ? (
              <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                {totalIssuesCount} {totalIssuesCount === 1 ? "issue" : "issues"}
              </span>
            ) : (
              <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800">
                Clean
              </span>
            )}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Checks that Conduits have static connector value '2' and MC Cables have static connector value '40 AST'.
          </p>
        </div>
        <span className="text-slate-400 text-lg">
          {isOpen ? "▲" : "▼"}
        </span>
      </button>

      {isOpen && (
        <div className="border-t border-slate-200 p-5 bg-slate-50/30">
          {rows.length === 0 ? (
            <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
              No connector specification issues found.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <th className="p-3">Package</th>
                    <th className="p-3">Markup Details</th>
                    <th className="p-3">Role</th>
                    <th className="p-3 text-center">Found Connectors</th>
                    <th className="p-3 text-center">Expected Connectors</th>
                    <th className="p-3 text-red-700">Issues</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.flatMap((row) => {
                    const failedMarkups =
                      row.connector_specification_consistency?.checked_markups?.filter(
                        (m) => m.status === "needs_review"
                      ) || [];

                    return failedMarkups.map((markup) => (
                      <tr
                        key={`${row.package_key}-${markup.markup_index}`}
                        className="border-b align-top"
                      >
                        <td className="p-3">
                          <button
                            onClick={() => onOpen(row.package_key)}
                            className="text-left font-semibold text-blue-700 hover:underline"
                          >
                            {row.package_key}
                          </button>
                          <div className="text-xs text-slate-500">
                            Source: {row.source} | Item: {row.item_id}
                          </div>
                        </td>
                        <td className="p-3 font-semibold text-slate-700">{markup.subject}</td>
                        <td className="p-3 uppercase font-semibold text-slate-500 text-xs">{markup.role}</td>
                        <td className="p-3 text-center font-mono text-xs">{markup.connectors || "—"}</td>
                        <td className="p-3 text-center font-bold font-mono text-xs text-indigo-700">{markup.expected}</td>
                        <td className="p-3 text-red-700 font-semibold">
                          <ListText items={markup.issues || []} />
                        </td>
                      </tr>
                    ));
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function TerminatorSpecificationReviewTable({
  rows,
  onOpen,
}: {
  rows: PackageValidation[];
  onOpen: (packageKey: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  const totalIssuesCount = useMemo(() => {
    return rows.reduce((acc, row) => {
      const failedMarkups =
        row.terminator_specification_consistency?.checked_markups?.filter(
          (m) => m.status === "needs_review"
        ) || [];
      return acc + failedMarkups.length;
    }, 0);
  }, [rows]);

  return (
    <section className="mb-6 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-5 text-left hover:bg-slate-50 transition-colors focus:outline-none"
      >
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            Terminator Specification Review
            {totalIssuesCount > 0 ? (
              <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                {totalIssuesCount} {totalIssuesCount === 1 ? "issue" : "issues"}
              </span>
            ) : (
              <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800">
                Clean
              </span>
            )}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Checks that MC Cables have terminators = (conductors * 2) + 2, and Wires have terminators = conductors * 2.
          </p>
        </div>
        <span className="text-slate-400 text-lg">
          {isOpen ? "▲" : "▼"}
        </span>
      </button>

      {isOpen && (
        <div className="border-t border-slate-200 p-5 bg-slate-50/30">
          {rows.length === 0 ? (
            <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
              No terminator specification issues found.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <th className="p-3">Package</th>
                    <th className="p-3">Markup Details</th>
                    <th className="p-3">Role</th>
                    <th className="p-3 text-center">Conductors</th>
                    <th className="p-3 text-center">Found Terminators</th>
                    <th className="p-3 text-center">Expected</th>
                    <th className="p-3 text-red-700">Issues</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.flatMap((row) => {
                    const failedMarkups =
                      row.terminator_specification_consistency?.checked_markups?.filter(
                        (m) => m.status === "needs_review"
                      ) || [];

                    return failedMarkups.map((markup) => (
                      <tr
                        key={`${row.package_key}-${markup.markup_index}`}
                        className="border-b align-top"
                      >
                        <td className="p-3">
                          <button
                            onClick={() => onOpen(row.package_key)}
                            className="text-left font-semibold text-blue-700 hover:underline"
                          >
                            {row.package_key}
                          </button>
                          <div className="text-xs text-slate-500">
                            Source: {row.source} | Item: {row.item_id}
                          </div>
                        </td>
                        <td className="p-3 font-semibold text-slate-700">{markup.subject}</td>
                        <td className="p-3 uppercase font-semibold text-slate-500 text-xs">{markup.role}</td>
                        <td className="p-3 text-center font-bold text-slate-700">{markup.conductors}</td>
                        <td className="p-3 text-center font-mono text-xs">{markup.terminators || "—"}</td>
                        <td className="p-3 text-center font-bold font-mono text-xs text-indigo-700">{markup.expected}</td>
                        <td className="p-3 text-red-700 font-semibold">
                          <ListText items={markup.issues || []} />
                        </td>
                      </tr>
                    ));
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function VoltageDropReviewTable({
  rows,
  onOpen,
}: {
  rows: PackageValidation[];
  onOpen: (packageKey: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  const totalFlaggedConduits = useMemo(() => {
    return rows.reduce((acc, row) => {
      const flagged = row.voltage_drop_review?.flagged_conduits || [];
      return acc + flagged.length;
    }, 0);
  }, [rows]);

  return (
    <section className="mb-6 rounded-xl border border-amber-200 bg-white shadow-sm overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-5 text-left hover:bg-amber-50/40 transition-colors focus:outline-none"
      >
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2 text-slate-900">
            <span>⚡ Voltage Drop Review (Conduits &gt; 90 ft)</span>
            {totalFlaggedConduits > 0 ? (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900 border border-amber-300">
                {totalFlaggedConduits} {totalFlaggedConduits === 1 ? "conduit flagged" : "conduits flagged"}
              </span>
            ) : (
              <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800">
                All Under 90 ft
              </span>
            )}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Flags all conduits with length exceeding 90 ft for manual electrical voltage drop calculation and wire sizing verification.
          </p>
        </div>
        <span className="text-slate-400 text-lg">
          {isOpen ? "▲" : "▼"}
        </span>
      </button>

      {isOpen && (
        <div className="border-t border-amber-200 p-5 bg-amber-50/20">
          {rows.length === 0 ? (
            <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
              No conduits found exceeding the 90 ft voltage drop review threshold.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <th className="p-3">Package</th>
                    <th className="p-3">Conduit Subject</th>
                    <th className="p-3">From</th>
                    <th className="p-3">To</th>
                    <th className="p-3">Circuits</th>
                    <th className="p-3 text-center">Measured Length</th>
                    <th className="p-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.flatMap((row) => {
                    const flagged = row.voltage_drop_review?.flagged_conduits || [];
                    return flagged.map((conduit, idx) => (
                      <tr
                        key={`${row.package_key}-${conduit.markup_index || idx}`}
                        className="border-b align-top hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="p-3">
                          <button
                            onClick={() => onOpen(row.package_key)}
                            className="text-left font-semibold text-blue-700 hover:underline"
                          >
                            {row.package_key}
                          </button>
                          <div className="text-xs text-slate-500">
                            Item ID: <span className="font-mono font-bold text-slate-700">{conduit.item_id}</span>
                          </div>
                        </td>
                        <td className="p-3 font-semibold text-slate-800">
                          {conduit.subject}
                        </td>
                        <td className="p-3 font-mono text-xs text-slate-700">
                          {conduit.from || "—"}
                        </td>
                        <td className="p-3 font-mono text-xs text-slate-700">
                          {conduit.to || "—"}
                        </td>
                        <td className="p-3 font-mono text-xs text-indigo-700 font-semibold">
                          {conduit.circuit_number_raw || "—"}
                        </td>
                        <td className="p-3 text-center">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                            ⚡ {conduit.length_ft.toFixed(1)} ft
                          </span>
                          <div className="text-[10px] text-slate-400 mt-0.5">&gt; 90 ft threshold</div>
                        </td>
                        <td className="p-3 text-center">
                          <span className="inline-block px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            Requires Voltage Drop Review
                          </span>
                        </td>
                      </tr>
                    ));
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function PackageTable({
  title,
  description,
  rows,
  onOpen,
  compact = false,
}: {
  title: string;
  description: string;
  rows: PackageValidation[];
  onOpen: (packageKey: string) => void;
  compact?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);

  if (compact) {
    return (
      <section className="mb-0">
        {rows.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
            No packages found.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <th className="p-3">Package</th>
                  <th className="p-3">Main Category</th>
                  <th className="p-3">Class Name</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Green</th>
                  <th className="p-3">Conduit Circuits</th>
                  <th className="p-3">Wire/Callout Circuits</th>
                  <th className="p-3">Missing</th>
                  <th className="p-3">Extra</th>
                  <th className="p-3">Issues</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.package_key} className="border-b align-top">
                    <td className="p-3">
                      <button
                        onClick={() => onOpen(row.package_key)}
                        className="text-left font-semibold text-blue-700 hover:underline"
                      >
                        {row.package_key}
                      </button>
                      <div className="text-xs text-slate-500">
                        Source: {row.source} | Item: {row.item_id}
                      </div>
                    </td>
                    <td className="p-3 font-semibold">{getMainCategory(row)}</td>
                    <td className="p-3">{getClassName(row)}</td>
                    <td className="p-3">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="p-3">
                      {row.green_present ? (
                        <span className="font-semibold text-green-700">Yes</span>
                      ) : (
                        <span className="font-semibold text-red-700">No</span>
                      )}
                    </td>
                    <td className="p-3">
                      <ListText items={row.conduit_circuits} />
                    </td>
                    <td className="p-3">
                      <ListText items={row.wire_callout_circuits} />
                    </td>
                    <td className="p-3 text-red-700">
                      <ListText items={row.missing_from_related} />
                    </td>
                    <td className="p-3 text-red-700">
                      <ListText items={row.extra_in_related} />
                    </td>
                    <td className="p-3 text-red-700">
                      <ListText items={row.issues} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="mb-6 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-5 text-left hover:bg-slate-50 transition-colors focus:outline-none"
      >
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            {title}
            {rows.length > 0 ? (
              <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                {rows.length} {rows.length === 1 ? "package" : "packages"}
              </span>
            ) : (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                0 packages
              </span>
            )}
          </h2>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </div>
        <span className="text-slate-400 text-lg">
          {isOpen ? "▲" : "▼"}
        </span>
      </button>

      {isOpen && (
        <div className="border-t border-slate-200 p-5 bg-slate-50/30">
          {rows.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
              No packages found.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <th className="p-3">Package</th>
                    <th className="p-3">Main Category</th>
                    <th className="p-3">Class Name</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Green</th>
                    <th className="p-3">Conduit Circuits</th>
                    <th className="p-3">Wire/Callout Circuits</th>
                    <th className="p-3">Missing</th>
                    <th className="p-3">Extra</th>
                    <th className="p-3">Issues</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.package_key} className="border-b align-top">
                      <td className="p-3">
                        <button
                          onClick={() => onOpen(row.package_key)}
                          className="text-left font-semibold text-blue-700 hover:underline"
                        >
                          {row.package_key}
                        </button>
                        <div className="text-xs text-slate-500">
                          Source: {row.source} | Item: {row.item_id}
                        </div>
                      </td>
                      <td className="p-3 font-semibold">{getMainCategory(row)}</td>
                      <td className="p-3">{getClassName(row)}</td>
                      <td className="p-3">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="p-3">
                        {row.green_present ? (
                          <span className="font-semibold text-green-700">Yes</span>
                        ) : (
                          <span className="font-semibold text-red-700">No</span>
                        )}
                      </td>
                      <td className="p-3">
                        <ListText items={row.conduit_circuits} />
                      </td>
                      <td className="p-3">
                        <ListText items={row.wire_callout_circuits} />
                      </td>
                      <td className="p-3 text-red-700">
                        <ListText items={row.missing_from_related} />
                      </td>
                      <td className="p-3 text-red-700">
                        <ListText items={row.extra_in_related} />
                      </td>
                      <td className="p-3 text-red-700">
                        <ListText items={row.issues} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function DetailDrawer({
  detail,
  loading,
  onClose,
}: {
  detail: PackageDetail | null;
  loading: boolean;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50">
      <button
        aria-label="Close detail drawer"
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/40"
      />

      <aside className="absolute right-0 top-0 h-full w-full max-w-5xl overflow-y-auto bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
          <div>
            <h2 className="text-lg font-bold">Package Detail</h2>
            <p className="text-xs text-slate-500">
              Full validation evidence and raw XML-derived markup data
            </p>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold hover:bg-slate-50"
          >
            Close
          </button>
        </div>

        <div className="p-5">
          {loading && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
              Loading package detail...
            </div>
          )}

          {!loading && detail && (
            <PackageDetailPanel detail={detail} onClose={onClose} />
          )}
        </div>
      </aside>
    </div>
  );
}

function PackageDetailPanel({
  detail,
  onClose,
}: {
  detail: PackageDetail;
  onClose: () => void;
}) {
  const validation = detail.validation;
  const markups = detail.package.markups || [];

  const conduitMarkups = markups.filter((m) => m.role === "conduit");
  const wireMarkups = markups.filter((m) =>
    ["wire", "callout", "mc_cable"].includes(m.role)
  );
  const boxMarkups = markups.filter((m) => m.role === "box");
  const otherMarkups = markups.filter(
    (m) => !["conduit", "wire", "callout", "mc_cable", "box"].includes(m.role)
  );

  return (
    <section className="mb-6 rounded-xl border border-blue-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">
            Package Detail: {validation.package_key}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Strict exact circuit-group matching. Grouped circuits are not treated
            as equivalent to individual circuits.
          </p>
        </div>


      </div>

      <div className="mb-5 grid gap-3 md:grid-cols-4">
        <MiniField label="Status" value={<StatusBadge status={validation.status} />} />
        <MiniField label="Confidence" value={validation.confidence} />
        <MiniField label="Source" value={validation.source} />
        <MiniField label="Item ID" value={validation.item_id} />
        <MiniField label="Green Present" value={validation.green_present ? "Yes" : "No"} />
        <MiniField label="Markup Count" value={String(validation.markup_count)} />
        <MiniField label="TO Values" value={(validation.to_values || []).join(", ") || "—"} />
        <MiniField label="Package Type" value={validation.package_type} />
      </div>

      <div className="mb-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
        <h3 className="mb-3 font-semibold">Validation Evidence</h3>
        <div className="grid gap-4 md:grid-cols-3">
          <EvidenceBlock title="Conduit Circuits" items={validation.conduit_circuits} />
          <EvidenceBlock title="Wire/Callout Circuits" items={validation.wire_callout_circuits} />
          <EvidenceBlock title="Box Circuits" items={validation.box_circuits} />
          <EvidenceBlock title="Missing" items={validation.missing_from_related} danger />
          <EvidenceBlock title="Extra" items={validation.extra_in_related} danger />
          <EvidenceBlock title="Issues" items={validation.issues} danger />
        </div>
      </div>

      <ItemIdConsistencyDetail consistency={validation.item_id_consistency} />

      <SubjectMetadataConsistencyDetail consistency={validation.subject_metadata_consistency} />

      <WireIdSequenceDetail consistency={validation.wire_id_sequence_consistency} />

      <WirePhaseCircuitDetail consistency={validation.wire_phase_circuit_consistency} />

      <DuplicateComponentConsistencyDetail consistency={validation.duplicate_component_consistency} />

      <ConnectorSpecificationConsistencyDetail consistency={validation.connector_specification_consistency} />

      <TerminatorSpecificationConsistencyDetail consistency={validation.terminator_specification_consistency} />

      <VoltageDropReviewDetail review={validation.voltage_drop_review} />

      <MarkupTable title="Conduit Markups" rows={conduitMarkups} />
      <MarkupTable title="Wire / Callout / MC Cable Markups" rows={wireMarkups} />
      <MarkupTable title="Box Markups" rows={boxMarkups} />
      <MarkupTable title="Other Markups" rows={otherMarkups} />
    </section>
  );
}

function MiniField({
  label,
  value,
}: {
  label: string;
  value: string | React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="mb-1 text-xs uppercase tracking-wide text-slate-500">
        {label}
      </div>
      <div className="text-sm font-semibold">{value}</div>
    </div>
  );
}

function EvidenceBlock({
  title,
  items,
  danger = false,
}: {
  title: string;
  items: string[];
  danger?: boolean;
}) {
  return (
    <div>
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </div>
      <div className={danger ? "text-sm text-red-700" : "text-sm"}>
        <ListText items={items} />
      </div>
    </div>
  );
}

function ItemIdConsistencyDetail({
  consistency,
}: {
  consistency?: ItemIdConsistency;
}) {
  if (!consistency) {
    return null;
  }

  const hasIssue = consistency.status === "needs_review";

  return (
    <div className="mb-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <h3 className="mb-3 font-semibold">ITEM-ID Consistency</h3>

      <div className="mb-4 grid gap-4 md:grid-cols-4">
        <EvidenceBlock
          title="Status"
          items={[consistency.status]}
          danger={hasIssue}
        />
        <EvidenceBlock
          title="FROM Values"
          items={consistency.real_from_values}
          danger={!consistency.from_consistent}
        />
        <EvidenceBlock
          title="Real TO Values"
          items={consistency.real_to_values}
          danger={!consistency.to_consistent}
        />
        <EvidenceBlock
          title="Issues"
          items={consistency.issues}
          danger={hasIssue}
        />
      </div>

      <div className="text-xs text-slate-500">
        Note: Empty and NONE TO values are ignored for TO consistency.
      </div>
    </div>
  );
}

function DuplicateComponentConsistencyDetail({
  consistency,
}: {
  consistency?: DuplicateComponentConsistency;
}) {
  if (!consistency) {
    return null;
  }

  const hasIssue = consistency.status === "needs_review";

  return (
    <div className="mb-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <h3 className="mb-3 font-semibold">Duplicate Component Consistency</h3>

      <div className="grid gap-4 md:grid-cols-4">
        <EvidenceBlock
          title="Status"
          items={[consistency.status]}
          danger={hasIssue}
        />
        <EvidenceBlock
          title="Conduits"
          items={[String(consistency.conduit_count || 0)]}
          danger={consistency.conduit_count > 1}
        />
        <EvidenceBlock
          title="Boxes & MC Cables"
          items={[
            `Boxes: ${consistency.box_count || 0}`,
            `Cables: ${consistency.mc_cable_count || 0}`
          ]}
          danger={consistency.box_count > 1 || consistency.mc_cable_count > 1}
        />
        <EvidenceBlock
          title="Issues"
          items={consistency.issues}
          danger={hasIssue}
        />
      </div>
    </div>
  );
}

function ConnectorSpecificationConsistencyDetail({
  consistency,
}: {
  consistency?: ConnectorSpecificationConsistency;
}) {
  if (!consistency) {
    return null;
  }

  const hasIssue = consistency.status === "needs_review";

  return (
    <div className="mb-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <h3 className="mb-3 font-semibold">Connector Specification Consistency</h3>

      <div className="mb-4 grid gap-4 md:grid-cols-3">
        <EvidenceBlock
          title="Status"
          items={[consistency.status]}
          danger={hasIssue}
        />
        <EvidenceBlock
          title="Issues"
          items={consistency.issues}
          danger={hasIssue}
        />
        <EvidenceBlock
          title="Checked Markups"
          items={[String(consistency.checked_markups?.length || 0)]}
        />
      </div>

      {consistency.checked_markups?.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b bg-slate-50 uppercase tracking-wide text-slate-500">
                <th className="p-2">Markup Details</th>
                <th className="p-2">Role</th>
                <th className="p-2 text-center">Found Connectors</th>
                <th className="p-2 text-center">Expected</th>
                <th className="p-2 text-red-700">Issues</th>
              </tr>
            </thead>
            <tbody>
              {consistency.checked_markups.map((m, idx) => (
                <tr
                  key={`${m.markup_index}-${idx}`}
                  className="border-b align-top"
                >
                  <td className="p-2 font-semibold text-slate-700">{m.subject}</td>
                  <td className="p-2 uppercase text-slate-500 font-bold">{m.role}</td>
                  <td className="p-2 text-center font-mono">{m.connectors || "—"}</td>
                  <td className="p-2 text-center font-bold font-mono text-indigo-700">{m.expected}</td>
                  <td className="p-2 text-red-700">
                    <ListText items={m.issues || []} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function TerminatorSpecificationConsistencyDetail({
  consistency,
}: {
  consistency?: TerminatorSpecificationConsistency;
}) {
  if (!consistency) {
    return null;
  }

  const hasIssue = consistency.status === "needs_review";

  return (
    <div className="mb-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <h3 className="mb-3 font-semibold">Terminator Specification Consistency</h3>

      <div className="mb-4 grid gap-4 md:grid-cols-4">
        <EvidenceBlock
          title="Status"
          items={[consistency.status]}
          danger={hasIssue}
        />
        <EvidenceBlock
          title="Issues"
          items={consistency.issues}
          danger={hasIssue}
        />
        <EvidenceBlock
          title="Checked Markups"
          items={[String(consistency.checked_markups?.length || 0)]}
        />
      </div>

      {consistency.checked_markups?.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b bg-slate-50 uppercase tracking-wide text-slate-500">
                <th className="p-2">Markup Details</th>
                <th className="p-2">Role</th>
                <th className="p-2 text-center">Conductors</th>
                <th className="p-2 text-center">Found Terminators</th>
                <th className="p-2 text-center">Expected</th>
                <th className="p-2 text-red-700">Issues</th>
              </tr>
            </thead>
            <tbody>
              {consistency.checked_markups.map((m, idx) => (
                <tr
                  key={`${m.markup_index}-${idx}`}
                  className="border-b align-top"
                >
                  <td className="p-2 font-semibold text-slate-700">{m.subject}</td>
                  <td className="p-2 uppercase text-slate-500 font-bold">{m.role}</td>
                  <td className="p-2 text-center font-bold">{m.conductors}</td>
                  <td className="p-2 text-center font-mono">{m.terminators || "—"}</td>
                  <td className="p-2 text-center font-bold font-mono text-indigo-700">{m.expected}</td>
                  <td className="p-2 text-red-700 font-semibold">
                    <ListText items={m.issues || []} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function VoltageDropReviewDetail({
  review,
}: {
  review?: VoltageDropReview;
}) {
  if (!review || review.status === "not_applicable") {
    return null;
  }

  const hasIssue = review.status === "needs_voltage_drop_review";

  return (
    <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50/20 p-4">
      <h3 className="mb-3 font-semibold flex items-center gap-2 text-slate-900">
        <span>⚡ Conduit Length &amp; Voltage Drop Review</span>
        {hasIssue ? (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900 border border-amber-300">
            &gt; 90 ft Threshold Exceeded
          </span>
        ) : (
          <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">
            Under 90 ft
          </span>
        )}
      </h3>

      <div className="mb-4 grid gap-4 md:grid-cols-4">
        <EvidenceBlock
          title="Status"
          items={[review.status]}
          danger={hasIssue}
        />
        <EvidenceBlock
          title="Flagged Conduits"
          items={[`${review.flagged_count || 0} of ${review.total_conduits || 0}`]}
          danger={hasIssue}
        />
        <EvidenceBlock
          title="Review Threshold"
          items={[`${review.threshold_ft || 90} ft`]}
        />
        <EvidenceBlock
          title="Issues"
          items={review.issues}
          danger={hasIssue}
        />
      </div>

      {review.checked_conduits && review.checked_conduits.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b bg-slate-50 uppercase tracking-wide text-slate-500">
                <th className="p-2">Conduit Subject</th>
                <th className="p-2">From</th>
                <th className="p-2">To</th>
                <th className="p-2">Circuits</th>
                <th className="p-2 text-center">Length (ft)</th>
                <th className="p-2 text-center">Status</th>
              </tr>
            </thead>
            <tbody>
              {review.checked_conduits.map((c, idx) => (
                <tr key={idx} className="border-b align-top">
                  <td className="p-2 font-semibold text-slate-700">{c.subject}</td>
                  <td className="p-2 font-mono">{c.from || "—"}</td>
                  <td className="p-2 font-mono">{c.to || "—"}</td>
                  <td className="p-2 font-mono text-indigo-700">{c.circuit_number_raw || "—"}</td>
                  <td className="p-2 text-center font-bold">
                    <span className={c.exceeds_threshold ? "text-amber-800 font-bold bg-amber-100 px-2 py-0.5 rounded border border-amber-300" : "text-slate-700"}>
                      {c.length_ft.toFixed(1)} ft
                    </span>
                  </td>
                  <td className="p-2 text-center">
                    {c.exceeds_threshold ? (
                      <span className="text-amber-900 font-bold text-[10px] bg-amber-100 px-2 py-0.5 rounded-full border border-amber-300">
                        ⚡ Check Voltage Drop
                      </span>
                    ) : (
                      <span className="text-green-700 text-[10px] bg-green-50 px-2 py-0.5 rounded-full border border-green-200">
                        Pass (&le; 90 ft)
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function SubjectMetadataConsistencyDetail({
  consistency,
}: {
  consistency?: SubjectMetadataConsistency;
}) {
  if (!consistency) {
    return null;
  }

  const hasIssue = consistency.status === "needs_review";

  return (
    <div className="mb-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <h3 className="mb-3 font-semibold">Subject Metadata Consistency</h3>

      <div className="mb-4 grid gap-4 md:grid-cols-3">
        <EvidenceBlock
          title="Status"
          items={[consistency.status]}
          danger={hasIssue}
        />
        <EvidenceBlock
          title="Issues"
          items={consistency.issues}
          danger={hasIssue}
        />
        <EvidenceBlock
          title="Checked Markups"
          items={[String(consistency.markup_results?.length || 0)]}
        />
      </div>

      {consistency.markup_results?.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b bg-slate-50 uppercase tracking-wide text-slate-500">
                <th className="p-2">Index</th>
                <th className="p-2">Role</th>
                <th className="p-2">Subject</th>
                <th className="p-2">Field</th>
                <th className="p-2">Subject Value</th>
                <th className="p-2">XML Value</th>
                <th className="p-2">Match</th>
              </tr>
            </thead>
            <tbody>
              {consistency.markup_results.flatMap((result) =>
                result.checks.map((check, index) => (
                  <tr
                    key={`${result.markup_index}-${check.field}-${index}`}
                    className="border-b align-top"
                  >
                    <td className="p-2">{result.markup_index}</td>
                    <td className="p-2">{result.role}</td>
                    <td className="p-2">{result.subject}</td>
                    <td className="p-2 font-semibold">{check.field}</td>
                    <td className="p-2">{check.subject_value || "NOT FOUND"}</td>
                    <td className="p-2">{check.xml_value || "—"}</td>
                    <td className={check.match ? "p-2 text-green-700" : "p-2 text-red-700"}>
                      {check.match ? "Yes" : "No"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function WireIdSequenceDetail({
  consistency,
}: {
  consistency?: WireIdSequenceConsistency;
}) {
  if (!consistency) {
    return null;
  }

  const hasIssue = consistency.status === "needs_review";

  return (
    <div className="mb-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <h3 className="mb-3 font-semibold">Wire ID Sequence Consistency</h3>

      <div className="mb-4 grid gap-4 md:grid-cols-3">
        <EvidenceBlock
          title="Status"
          items={[consistency.status]}
          danger={hasIssue}
        />
        <EvidenceBlock
          title="Issues"
          items={consistency.issues}
          danger={hasIssue}
        />
        <EvidenceBlock
          title="Checked Families"
          items={[String(consistency.family_results?.length || 0)]}
        />
      </div>

      {consistency.family_results?.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b bg-slate-50 uppercase tracking-wide text-slate-500">
                <th className="p-2">Wire Family</th>
                <th className="p-2">Status</th>
                <th className="p-2">Actual IDs</th>
                <th className="p-2">Expected IDs</th>
                <th className="p-2">Missing IDs</th>
                <th className="p-2">Duplicate IDs</th>
                <th className="p-2">Affected Markups</th>
                <th className="p-2">Issues</th>
              </tr>
            </thead>
            <tbody>
              {consistency.family_results.map((family) => (
                <tr
                  key={family.wire_family}
                  className="border-b align-top"
                >
                  <td className="p-2">{family.wire_family}</td>
                  <td className={family.status === "needs_review" ? "p-2 text-red-700" : "p-2 text-green-700"}>
                    {family.status}
                  </td>
                  <td className="p-2">
                    {family.actual_ids.map((id) => `ID#${id}`).join(", ") || "—"}
                  </td>
                  <td className="p-2">
                    {family.expected_ids.map((id) => `ID#${id}`).join(", ") || "—"}
                  </td>
                  <td className="p-2 text-red-700">
                    {family.missing_ids.map((id) => `ID#${id}`).join(", ") || "—"}
                  </td>
                  <td className="p-2 text-red-700">
                    {family.duplicate_ids.map((id) => `ID#${id}`).join(", ") || "—"}
                  </td>
                  <td className="p-2">
                    {family.affected_markups.map((m) => `#${m.markup_index} ${m.subject}`).join(" | ")}
                  </td>
                  <td className="p-2 text-red-700">
                    <ListText items={family.issues || []} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function WirePhaseCircuitDetail({
  consistency,
}: {
  consistency?: WirePhaseCircuitConsistency;
}) {
  if (!consistency) {
    return null;
  }

  const hasIssue = consistency.status === "needs_review";

  return (
    <div className="mb-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <h3 className="mb-3 font-semibold">Wire Phase Circuit Consistency</h3>

      <div className="mb-4 grid gap-4 md:grid-cols-3">
        <EvidenceBlock
          title="Status"
          items={[consistency.status]}
          danger={hasIssue}
        />
        <EvidenceBlock
          title="Issues"
          items={consistency.issues}
          danger={hasIssue}
        />
        <EvidenceBlock
          title="Checked Markups"
          items={[String(consistency.checked_markups?.length || 0)]}
        />
      </div>

      {consistency.checked_markups?.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b bg-slate-50 uppercase tracking-wide text-slate-500">
                <th className="p-2">Markup Index</th>
                <th className="p-2">Subject</th>
                <th className="p-2">Subject Phase</th>
                <th className="p-2">Circuit Raw</th>
                <th className="p-2">Circuit Numbers</th>
                <th className="p-2">Phase Matching Results</th>
                <th className="p-2">Issues</th>
              </tr>
            </thead>
            <tbody>
              {consistency.checked_markups.map((markup) => (
                <tr
                  key={markup.markup_index}
                  className="border-b align-top"
                >
                  <td className="p-2">#{markup.markup_index}</td>
                  <td className="p-2">{markup.subject}</td>
                  <td className="p-2">{markup.subject_phase}</td>
                  <td className="p-2 font-mono">{markup.circuit_number_raw || "—"}</td>
                  <td className="p-2 font-mono">
                    {markup.circuit_numbers?.join(", ") || "—"}
                  </td>
                  <td className="p-2">
                    <div className="space-y-1">
                      {markup.circuit_results?.map((res, i) => (
                        <div key={i} className={res.match ? "text-green-700" : "text-red-700"}>
                          Circuit {res.circuit_number}: {res.subject_phase} vs {res.expected_phase} ({res.match ? "Match" : "Mismatch"})
                        </div>
                      )) || "—"}
                    </div>
                  </td>
                  <td className="p-2 text-red-700">
                    <ListText items={markup.issues || []} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function MarkupTable({ title, rows }: { title: string; rows: Markup[] }) {
  return (
    <div className="mb-5">
      <h3 className="mb-2 font-semibold">{title}</h3>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-500">
          No markups found.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b bg-slate-50 uppercase tracking-wide text-slate-500">
                <th className="p-2">Index</th>
                <th className="p-2">Role</th>
                <th className="p-2">Subject</th>
                <th className="p-2">Category</th>
                <th className="p-2">FROM</th>
                <th className="p-2">TO</th>
                <th className="p-2">Raw Circuit</th>
                <th className="p-2">Parsed Groups</th>
                <th className="p-2">Measurement</th>
                <th className="p-2">Layer</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.markup_index}-${row.subject}`} className="border-b align-top">
                  <td className="p-2">{row.markup_index}</td>
                  <td className="p-2 font-semibold">{row.role}</td>
                  <td className="p-2">{row.subject}</td>
                  <td className="p-2">{row.category}</td>
                  <td className="p-2">{row.from}</td>
                  <td className="p-2">{row.to}</td>
                  <td className="p-2 font-mono">{row.circuit_number_raw || "—"}</td>
                  <td className="p-2">
                    <ListText items={row.circuit_groups} />
                  </td>
                  <td className="p-2">
                    {[row.measurement_value, row.measurement_unit]
                      .filter(Boolean)
                      .join(" ") || "—"}
                  </td>
                  <td className="p-2">{row.layer || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
