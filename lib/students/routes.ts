/** Routes module élèves (hub + fiche). */

export function studentDetailPath(
  workspaceHome: `/${string}`,
  id: string,
): `/${string}` {
  const base = workspaceHome.replace(/\/$/, "") as `/${string}`;
  return `${base}/students/${encodeURIComponent(id)}` as `/${string}`;
}

export function studentListPath(
  workspaceHome: `/${string}`,
  tab?: string | null,
): `/${string}` {
  const base = workspaceHome.replace(/\/$/, "") as `/${string}`;
  if (!tab || tab === "all") return `${base}/students` as `/${string}`;
  return `${base}/students?tab=${encodeURIComponent(tab)}` as `/${string}`;
}
