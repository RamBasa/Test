import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({ baseURL: API });

export async function runImageCompare(reference, candidate) {
    const fd = new FormData();
    fd.append("reference", reference);
    fd.append("candidate", candidate);
    const { data } = await api.post("/qc/image", fd, {
        headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
}

export async function runHtmlCompare(reference, candidate, mode = "html") {
    const fd = new FormData();
    fd.append("reference", reference);
    fd.append("candidate", candidate);
    fd.append("mode", mode);
    const { data } = await api.post("/qc/html", fd, {
        headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
}

export async function runGifCompare(reference, candidate) {
    const fd = new FormData();
    fd.append("reference", reference);
    fd.append("candidate", candidate);
    const { data } = await api.post("/qc/gif", fd, {
        headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
}

export async function runBrandValidate(image, approvedHex = "") {
    const fd = new FormData();
    fd.append("image", image);
    if (approvedHex) fd.append("approved_hex", approvedHex);
    const { data } = await api.post("/qc/brand", fd, {
        headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
}

export async function getResponsiveViewports(url) {
    const { data } = await api.post("/qc/responsive", { url });
    return data;
}

export async function listReports(limit = 100) {
    const { data } = await api.get(`/qc/reports?limit=${limit}`);
    return data;
}

export async function getReport(id) {
    const { data } = await api.get(`/qc/reports/${id}`);
    return data;
}

export async function deleteReport(id) {
    const { data } = await api.delete(`/qc/reports/${id}`);
    return data;
}

export function reportExportUrl(id, format = "json") {
    return `${API}/qc/reports/${id}/export.${format}`;
}

export function resolveUrl(pathLike) {
    if (!pathLike) return "";
    if (pathLike.startsWith("http")) return pathLike;
    return `${BACKEND_URL}${pathLike}`;
}
