const BASE = "http://localhost:5000/api/capsules";

async function request(path = "", method = "GET", body) {
  const res = await fetch(BASE + path, {
    method,
    headers: body && { "Content-Type": "application/json" },
    body: body && JSON.stringify(body)
  }).catch(() => { throw new Error("Cannot reach the backend. Is it running on port 5000?"); });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

export const getCapsules = () => request();
export const createCapsule = capsule => request("", "POST", capsule);
export const reviewCapsule = (id, review) => request("/" + encodeURIComponent(id), "PATCH", review);
export const deleteCapsule = id => request("/" + encodeURIComponent(id), "DELETE");
