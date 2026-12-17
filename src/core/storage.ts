import { validate, type Design } from "./model";
import custom from "../configs/client.json";
const key =
  "swatch.v1." +
  import.meta.env.MODE +
  "." +
  JSON.stringify(custom)
    .split("")
    .reduce((hash, c) => (Math.imul(hash, 31) + c.charCodeAt(0)) | 0, 0);
export const localStore = {
  read() {
    try {
      return validate(JSON.parse(localStorage.getItem(key) ?? "null"));
    } catch {
      return null;
    }
  },
  write(d: Design) {
    try {
      localStorage.setItem(key, JSON.stringify(d));
      return true;
    } catch {
      return false;
    }
  },
};

import { hash } from "./library";
import { prepare } from "./art";
export const projectID = (d: Design) => hash(d.title + JSON.stringify(d.pages));
export function archive(d: Design) {
  try {
    localStorage.setItem(key + ".project." + projectID(d), JSON.stringify(d));
    return true;
  } catch {
    return false;
  }
}
export function projects(current: Design) {
  const list = [current];
  let keys: string[];
  try {
    keys = Object.keys(localStorage);
  } catch {
    return list;
  }
  for (const k of keys) {
    if (!k.startsWith(key + ".project.") || k.endsWith(projectID(current)))
      continue;
    try {
      list.push(prepare(validate(JSON.parse(localStorage.getItem(k)!))));
    } catch {
      continue;
    }
  }
  return list;
}
export const themeKey = key + ".theme";
