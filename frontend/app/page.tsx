"use client";

import { useMemo, useState } from "react";
import * as XLSX from "xlsx";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";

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
  role_counts: Record<string, number>;
  category_counts: Record<string, number>;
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

type UploadResponse = {
  project_id: string;
  summary: Summary;
};

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    verified_xml: "bg-green-100 text-green-800",
    needs_review: "bg-red-100 text-red-800",
    partially_verified_xml: "bg-yellow-100 text-yellow-800",
    box_package: "bg-blue-100 text-blue-800",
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
  const [projectId, setProjectId] = useState<string>("");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [allPackages, setAllPackages] = useState<PackageValidation[]>([]);
  const [selectedPackage, setSelectedPackage] = useState<PackageDetail | null>(
    null
  );
  const [detailLoading, setDetailLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const needsReview = useMemo(
    () => allPackages.filter((p) => p.status === "needs_review"),
    [allPackages]
  );

  const partial = useMemo(
    () => allPackages.filter((p) => p.status === "partially_verified_xml"),
    [allPackages]
  );

  const cleanPackages = useMemo(
    () =>
      allPackages.filter(
        (p) =>
          p.status !== "needs_review" &&
          p.status !== "partially_verified_xml"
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

  async function handleUpload() {
    if (!file) {
      setError("Please select an XML file first.");
      return;
    }

    setLoading(true);
    setError("");
    setSummary(null);
    setAllPackages([]);
    setProjectId("");
    setSelectedPackage(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(`${API_BASE_URL}/api/projects/upload`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const err = await response.json().catch(() => null);
        throw new Error(err?.detail || "Upload failed");
      }

      const data: UploadResponse = await response.json();

      setProjectId(data.project_id);
      setSummary(data.summary);

      const packages = await fetchAllPackages(data.project_id);
      setAllPackages(packages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6">
          <h1 className="text-3xl font-bold">Circuit XML Validator</h1>
          <p className="mt-2 text-sm text-slate-600">
            Upload a markup XML file and validate circuit/package consistency
            using strict exact circuit-group matching.
          </p>
        </header>

        <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold">Upload XML</h2>

          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <input
              type="file"
              accept=".xml"
              onChange={(event) => {
                setFile(event.target.files?.[0] || null);
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white p-2 text-sm md:w-auto"
            />

            <button
              onClick={handleUpload}
              disabled={loading}
              className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Processing..." : "Upload & Validate"}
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

            {(selectedPackage || detailLoading) && (

  <DetailDrawer

    detail={selectedPackage}

    loading={detailLoading}

    onClose={() => setSelectedPackage(null)}

  />

)}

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

            <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-2 text-lg font-semibold">
                Verified / Clean Items by Category
              </h2>
              <p className="mb-4 text-sm text-slate-600">
                Needs Review and Partially Verified items are not repeated here.
              </p>

              {CATEGORY_PRIORITY.map((category) => {
                const rows = cleanPackages.filter(
                  (p) => getMainCategory(p) === category
                );

                if (rows.length === 0) return null;

                return (
                  <div key={category} className="mb-8">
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
              })}
            </section>
          </>
        )}
      </div>
    </main>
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
  return (
    <section
      className={
        compact
          ? "mb-0"
          : "mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      }
    >
      {!compact && (
        <div className="mb-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="mt-1 text-sm text-slate-600">{description}</p>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
          No packages found.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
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
