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
