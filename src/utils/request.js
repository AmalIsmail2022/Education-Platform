import axios from "axios";
import { getDeviceId } from "./device";

// the API is served by this same Next.js app, so requests stay on this origin
const request = axios.create({
  baseURL: "",
});

// every request says which browser it comes from (see lib/device.js)
request.interceptors.request.use((config) => {
  const deviceId = getDeviceId();
  if (deviceId) config.headers["X-Device-Id"] = deviceId;
  return config;
});

export default request;
