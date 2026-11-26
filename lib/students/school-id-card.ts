/**
 * Carte scolaire imprimable (A7 paysage) — ouverture navigateur → Enregistrer en PDF.
 * Aucune marque tierce sur le document (AGENTS.md).
 */

export type SchoolIdCardPayload = {
  schoolName: string;
  fullName: string;
  matricule: string;
  className: string;
  academicYearLabel: string;
  sexLabel: string;
  dateOfBirth: string;
  nationality: string;
  photoDataUrl: string | null;
  generatedLabel: string;
  title: string;
  labels: {
    matricule: string;
    className: string;
    year: string;
    sex: string;
    birth: string;
    nationality: string;
  };
};

async function blobUrlToDataUrl(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function openStudentSchoolIdCardPrint(
  payload: SchoolIdCardPayload & { photoObjectUrl?: string | null },
): Promise<void> {
  const photoDataUrl =
    payload.photoDataUrl ?? (await blobUrlToDataUrl(payload.photoObjectUrl ?? null));

  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(payload.title)} — ${escapeHtml(payload.fullName)}</title>
  <style>
    @page { size: 105mm 74mm; margin: 4mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Segoe UI", system-ui, sans-serif;
      color: #1c1c1e;
      background: #fff;
    }
    .card {
      width: 97mm;
      height: 66mm;
      border: 1.2pt solid #1c1c1e;
      border-radius: 3mm;
      padding: 3.5mm;
      display: grid;
      grid-template-columns: 28mm 1fr;
      gap: 3.5mm;
    }
    .photo {
      width: 28mm;
      height: 36mm;
      object-fit: cover;
      border: 0.6pt solid #8e8e93;
      border-radius: 1.5mm;
      background: #f2f2f7;
    }
    .photo-ph {
      width: 28mm;
      height: 36mm;
      border: 0.6pt dashed #8e8e93;
      border-radius: 1.5mm;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 8pt;
      color: #8e8e93;
      text-align: center;
      padding: 2mm;
    }
    .school { font-size: 8pt; font-weight: 700; letter-spacing: 0.02em; text-transform: uppercase; }
    .title { font-size: 7pt; color: #636366; margin-top: 0.8mm; }
    .name { font-size: 11pt; font-weight: 700; margin-top: 2.5mm; line-height: 1.15; }
    .row { font-size: 7.5pt; margin-top: 1.2mm; }
    .label { color: #636366; }
    .foot { grid-column: 1 / -1; font-size: 6.5pt; color: #8e8e93; border-top: 0.4pt solid #d1d1d6; padding-top: 1.5mm; margin-top: 1mm; }
    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="card">
    <div>
      ${
        photoDataUrl
          ? `<img class="photo" src="${photoDataUrl}" alt="" />`
          : `<div class="photo-ph">Photo</div>`
      }
    </div>
    <div>
      <div class="school">${escapeHtml(payload.schoolName)}</div>
      <div class="title">${escapeHtml(payload.title)}</div>
      <div class="name">${escapeHtml(payload.fullName)}</div>
      <div class="row"><span class="label">${escapeHtml(payload.labels.matricule)} · </span>${escapeHtml(payload.matricule || "—")}</div>
      <div class="row"><span class="label">${escapeHtml(payload.labels.className)} · </span>${escapeHtml(payload.className || "—")}</div>
      <div class="row"><span class="label">${escapeHtml(payload.labels.year)} · </span>${escapeHtml(payload.academicYearLabel || "—")}</div>
      <div class="row"><span class="label">${escapeHtml(payload.labels.sex)} · </span>${escapeHtml(payload.sexLabel || "—")}</div>
      <div class="row"><span class="label">${escapeHtml(payload.labels.birth)} · </span>${escapeHtml(payload.dateOfBirth || "—")}</div>
      <div class="row"><span class="label">${escapeHtml(payload.labels.nationality)} · </span>${escapeHtml(payload.nationality || "—")}</div>
    </div>
    <div class="foot">${escapeHtml(payload.generatedLabel)}</div>
  </div>
  <script>
    window.onload = function () {
      setTimeout(function () { window.print(); }, 250);
    };
  </script>
</body>
</html>`;

  const win = window.open("", "_blank", "noopener,noreferrer,width=720,height=520");
  if (!win) {
    throw new Error("POPUP_BLOCKED");
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
